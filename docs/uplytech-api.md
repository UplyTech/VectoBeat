# Connection to the UplyTech API

VectoBeat keeps its own backend: sign-in, sessions, plans, Stripe, invoices, API keys and roles. The connection comes on top of that. It is off until it is set up, and VectoBeat works the same when the UplyTech API is away.

If the two disagree, VectoBeat is right. What UplyTech changes through the central interface is written into VectoBeat's own tables.

Code: `frontend/lib/uplytech`. Migration: `frontend/prisma/history/20261231100000_uplytech`. State: `/control-panel/admin/uplytech` (owner and operations).

## Switching it on

All values are entered in the team area under Settings, UplyTech (`docs/settings.md`) and count as soon as they are applied. Only `UPLYTECH_CENTRAL_ACCESS`, `UPLYTECH_JWKS_URL`, `UPLYTECH_ASSERTION_ISSUER` and `UPLYTECH_ASSERTION_AUDIENCE` stay in the `.env`, because they decide who gets in from outside. Each part has a switch of its own.

| Variable | Meaning |
| --- | --- |
| `UPLYTECH_ENABLED` | `true` switches the connection on. Without it nothing is asked and nothing is sent |
| `UPLYTECH_API_URL` | Address of the API, for example `https://api.uplytech.de`. `http` only for a host without a dot in the own network |
| `UPLYTECH_API_KEY` | Key for licences, accounts and events. For connected accounts it has to belong to an operator account |
| `UPLYTECH_PLANS` | `licenses` (default) asks the licences of today, `entitlements` the coming address, `off` reads no licences |
| `UPLYTECH_TIER_MAP` | Names of plans that differ, for example `team:pro,basic:starter` |
| `UPLYTECH_WEBHOOK_SECRET` | Secret of the webhook, at least 16 characters. Two, separated by a comma, while one is being replaced |
| `UPLYTECH_CENTRAL_ACCESS` | `true` opens `/api/central/v1` |
| `UPLYTECH_JWKS_URL` | Public keys. Needed for central access, for example `https://api.uplytech.de/.well-known/jwks.json`. It does not follow `UPLYTECH_API_URL`, otherwise whoever changes that address in the Control Panel could let somebody in |
| `UPLYTECH_ASSERTION_ISSUER` | `iss` of the pass. Empty: `UPLYTECH_API_URL` without a slash at the end |
| `UPLYTECH_ASSERTION_AUDIENCE` | `aud` of the pass. Empty: `svc:vectobeat` |
| `UPLYTECH_ACCOUNT_LINK` | `true` shows "Your UplyTech account" in the account |
| `UPLYTECH_ACCOUNT_URL` | Where people sign in at UplyTech, for the hint when no account was found |
| `UPLYTECH_EVENTS_PATH` | Path that takes events, beginning with `/`. Empty: none are stored or sent |
| `UPLYTECH_COMPANY_DATA` | `true` reads the company data |
| `UPLYTECH_SALES` | `true` lets UplyTech decide about the sale of plans while `PAYMENTS_ENABLED` is empty |

Before switching on `UPLYTECH_CENTRAL_ACCESS`, `UPLYTECH_ACCOUNT_LINK` or `UPLYTECH_EVENTS_PATH`, have the privacy policy looked over: section 4 names the exchange of data, as something that happens only while it is switched on. Whoever sends more than it says has to change it first.

## Licences

`getGuildSubscriptionTier` in `lib/db.ts` decides in this order:

1. a plan in `subscriptions` that runs, also one that UplyTech has given through the central interface,
2. Pro days from points or tests,
3. an unpaid plan: the server is on Free, UplyTech is not asked,
4. the licence at UplyTech,
5. Free.

An answer counts for five minutes. While the API is away, the last one counts for a day, but never beyond the end of the licence. Nobody waits longer than two seconds, and after a failure nobody asks for 30 seconds. Up to 100 servers share a request.

The bot gets the plan together with the settings and needs no connection of its own.

## Webhook

`POST /api/webhooks/uplytech`, header `X-UplyTech-Signature: t=<seconds>,v1=<hex>`, HMAC-SHA256 over `<t>.<body>`, at most five minutes old. Events that begin with `license.`, `subscription.` or `entitlement.` empty the store: for one server if `data` holds `subject_type: "discord_guild"` and `subject_ref`, otherwise for all. What the message says about plans is not believed but asked for.

## Central interface

`/api/central/v1`, described in [`central-api.openapi.json`](./central-api.openapi.json). A test compares the description with the code.

Each request brings a pass, `Authorization: Bearer <JWT>`:

- signed with ES256, `kid` in the header, key from the configured address (kept for an hour, for a day while nobody answers),
- `iss`, `aud`, `iat`, `exp` at most 60 seconds after `iat`, five seconds of tolerance,
- `htm` is the method and `htu` the full path without the query, for example `/api/central/v1/guilds/123456789012345678/plan`,
- `jti` is used once. It is remembered in Redis. Without Redis the interface answers 503,
- `sub` is the ID of the person at UplyTech: letters, digits, `_`, `.`, `-`, at most 23 characters,
- `scopes` is a list with the right the address needs,
- `guild` is optional. With it the pass opens only addresses of this server.

| Right | Opens |
| --- | --- |
| `vectobeat:read` | whether it answers |
| `vectobeat:numbers:read` | sums |
| `vectobeat:plans:read`, `vectobeat:plans:write` | plans of servers, give and take back |
| `vectobeat:settings:read`, `vectobeat:settings:write` | settings of servers |
| `vectobeat:tickets:read`, `vectobeat:tickets:write` | tickets, answers, status, notes |
| `vectobeat:accounts:read` | accounts |
| `vectobeat:invoices:read` | invoices |

Every change and every look at plans, settings, tickets, accounts and invoices stands in the log of the team as "UplyTech" with `uplytech:<sub>`. If the entry cannot be written, the request is refused. There are 100 requests a minute per person, and 100 per address like everywhere else (`proxy.ts`).

Plans given this way cost nothing and stand in `subscriptions` as `uplytech_<server>`. They end on their day, or never with `"until": null`. A server with a bought plan is refused with `own_plan`: end that one first.

`DELETE /guilds/{guildId}/plan` takes back a given plan at once. If there is none, it ends the plan that was bought:

- Stripe comes first. If Stripe does not answer, the request fails with `service_away` and nothing has changed on either side.
- Without `when` the plan ends when the paid time is over. With `?when=now` it ends right away. `paidUntil` in the answer says what is left to refund. The refund itself is made by hand in Stripe.
- A yearly plan with our schedule (monthly after the first year) is released first. Any other schedule was set up by hand and is refused with `foreign_schedule`.
- The buyer gets a mail with the day and, if given, the `reason`.

## Connected accounts

Somebody clicks "Connect" in the account. Only then VectoBeat asks UplyTech with the Discord ID of the person, and stores the ID and name of the account there in `uplytech_accounts`. It is never public, is part of the data export and goes with the account. Sign-in stays as it is.

## Events

Rows wait in `uplytech_events` and are sent every minute, with ten tries over a good day. The table is separate from `community_outbox`, whose rows all go to the bot. Without `UPLYTECH_EVENTS_PATH` nothing is stored. What is left over is deleted after seven days.

| Event | Data |
| --- | --- |
| `server.joined` | nothing, the bot does not say which server |
| `plan.changed` | `guild_id`, `tier`, `status`, `until` |
| `ticket.created` | `ticket_id`, `source`, `priority` |
| `incident.started`, `incident.ended` | `kind` (`bot-away`, `same-error`), for `same-error` the number of servers |

The body is `{ id, event, product, created_at, data }`. `Idempotency-Key` holds the same `id`, because an event can arrive twice.

## Company data and sale

Name, address and mail come from `lib/legal/company.ts` and stay that way. From UplyTech only the tax line of the legal notice is taken, and only while ours is open. If something differs, the page in the team area says so.

`PAYMENTS_ENABLED` decides about the sale. Only when it is empty and `UPLYTECH_SALES` is on, the answer of UplyTech counts, for a day at most. The bot reads `PAYMENTS_ENABLED` alone: set it as soon as plans are sold for good.
