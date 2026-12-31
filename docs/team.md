# The area of the VectoBeat team

`/control-panel/admin` is for the people who run VectoBeat, not for customers. Code: `frontend/lib/team` and `frontend/lib/support`, `frontend/components/team`, `frontend/app/api/team`. Migrations: `frontend/prisma/history/20261227150000_team_area`, `frontend/prisma/history/20261230210000_support_ways`.

## Roles

`lib/team/roles.ts` is the only place that says who sees and changes what. Pages, sidebar and routes ask `may()`. The owner gives roles under People and servers.

| Role | Sees |
| --- | --- |
| Owner (`admin`) | everything; only this role gives roles and merges code |
| Operations (`operator`) | everything |
| Development | errors, GitHub, bot, plugins, state, log |
| Support | tickets, mail, people, plans, GitHub (opens tasks from a ticket) |
| Moderation | forum, bans |
| Translation | translations: suggestions, translators, drafts and files (`docs/translations.md`) |

Every change is written into `team_audit` before it happens. If the entry cannot be written, nothing is changed. Entries hold names of fields and numbers, no message texts.

## Settings

All values are entered under Settings (`docs/settings.md`) and count as soon as they are applied. Without them an area shows what is missing, nothing breaks.

### Mail

`SUPPORT_IMAP_HOST`, `SUPPORT_IMAP_USER`, `SUPPORT_IMAP_PASSWORD` and, if it is not 993, `SUPPORT_IMAP_PORT`. The mailbox is only read, every five minutes.

### Errors (Sentry)

1. In Sentry under Settings, Developer Settings, create an internal integration. Permissions: Issue & Event "Read & Write", Organization "Read", Member "Read". Copy the token into `SENTRY_AUTH_TOKEN`. Without the right for members nobody can be put in charge, the rest works.
2. `SENTRY_ORG` is the short name in the address, `https://<short name>.sentry.io`.
3. `SENTRY_PROJECTS` holds the short names of the projects, the website first, then the bot.
4. `SENTRY_BASE_URL` stays `https://de.sentry.io` for an organization in the EU region, otherwise `https://us.sentry.io`.

The page shows title, place, number and stack trace. Addresses, cookies, breadcrumbs and values of variables never leave the server, even if they were in Sentry. How errors get there: `docs/errors.md`.

### GitHub

`GITHUB_TEAM_TOKEN` is a fine-grained token (GitHub, Settings, Developer settings) with access to `UplyTech/VectoBeat` only. Repository permissions: Issues, Pull requests and Contents "Read and write" (Contents is needed for merging), Checks and Commit statuses "Read". It stays on the server. What the team writes appears under the account the token belongs to. Merging asks once more, only works for the owner, and only for the version that was on the screen.

### Alarms

`TEAM_ALERT_WEBHOOK` is a webhook of a private Discord channel (channel settings, Integrations), `TEAM_ALERT_EMAIL` an address. Each works alone. The same alarm comes at most once an hour. Cases:

| What | Who notices |
| --- | --- |
| the bot does not answer for three minutes, and when it is back | website |
| the website does not answer for three minutes, and when it is back | bot, only to Discord |
| songs break off on five or more servers within half an hour | bot, sends only the number of servers |
| a payment fails, or a webhook of Stripe cannot be processed | website |
| a cancellation cannot be confirmed or carried out | website |
| somebody reports an insult | website |

### UplyTech

The page "UplyTech" shows whether the connection to the UplyTech API is on, when it last worked and what is decided there. Owner and operations see it. "Check now" asks at once and forgets stored licences. Values and switches: `docs/uplytech-api.md`.

### Numbers of the day

Servers come from the measurements of the bot, new and lost ones from its reports (`team_days`, only sums). "Set up" counts servers with stored settings and servers on which music has played. Income is the sum of the running plans per month, costs come from `TEAM_MONTHLY_COSTS`. Only roles that change plans see money.

### Settings and keys

"Settings" holds everything VectoBeat needs to run, see `docs/settings.md`. "Keys" replaces the keys between website and bot and makes keys for developers outside the team. Both are for owner and operations only.

## Ways into support

All of them end in `contact_messages` and appear under Tickets, with their source:

- `form` contact form, `desk` support desk, `mail` mailbox
- `chat` in the Control Panel under Help. The answer appears there. With a mail address it also goes out by mail.
- `discord` with `/ticket` or the button in `/help`. The bot brings the answer as a private message with a button to reply. If private messages are closed, a note appears in the ticket.

Chat and Discord first ask what it is about and show the article that mostly helps. The questions are in `lib/support/questions.ts` and, shorter, in `bot/src/utils/support_topics.py`. The state of the bot goes along only if the person ticks it: connected, playing, volume, numbers of listeners and songs. Five open questions per person.

## Looking into the panel of a server

In a ticket with a server there is the button to ask for a look. The person gets a message, and in the Control Panel whoever manages the server allows an hour or a day, declines, or switches off requests for good. Then the team sees settings, DJ roles and what is playing, without webhook addresses and secrets. Nothing can be changed. Each look is logged first (`view_panel`) and shown to the people of the server under Help. A request without an answer expires after seven days.

## The bot around the clock

Belongs to Starter. Until plans are sold (`PAYMENTS_ENABLED`), a free server can ask under Sound and queue. The team decides under People and servers, `/control-panel/admin/people/always-on`. The website then sends `aroundTheClock` with the settings, and the bot stays. On the day plans are sold all of these end by themselves.
