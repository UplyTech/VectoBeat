# Frontend (Next.js) Overview

The control panel is a Next.js App Router project that shares the root `.env` with the bot. `frontend/Dockerfile` is the single build target and expects `plan-capabilities.json` plus the Prisma schema at build time.

## Stack
- Next.js 16.1+ (App Router), React 19, TypeScript 5 on Node 20
- Prisma (MySQL) for persistence and plan enforcement
- Socket.IO for queue/analytics broadcasts and dashboard live updates
- Stripe for billing and entitlement provisioning
- Vercel Speed Insights & Web Analytics for performance/usage telemetry

## Key Features
- **Dashboard**: Real-time control of the bot (volume, skip, pause).
- **Concierge**: Request support or custom features.
- **Domain Branding**: (Pro and Enterprise) Configure CNAME and custom embed branding.
- **Billing**: Stripe integration for subscription management.

## Running locally
```bash
cd frontend
npm install
set -a && source ../.env && set +a   # export the shared env
npm run dev -p 3050
```
The app listens on `http://localhost:3050` and assumes MySQL/Redis/Lavalink from the root compose stack.

## Tests & quality
- Integration and contract suite: `npm run test:server-settings` (auth gates, plan drift, queue-sync store durability, bot bridge contracts, concierge/success pod APIs).
- Lint: `npm run lint`
- Build: `npm run build`

## Deployment
- Built via `frontend/Dockerfile` using the repo root as context; the compose file and CI jobs mirror this.
- Provide the same keys as `.env.example` via your orchestrator; the container applies migrations before it serves anything.
- Stop old instances before `npx prisma migrate deploy` (see `docs/operations.md`); a rolling deploy across a migration can leave data the migration was meant to change.
- The runtime honours `PORT=3050` and pushes bot metrics/events when `BOT_STATUS_API_URL`/`BOT_STATUS_API_KEY` are set.

## First setup (`/welcome`)
People land here after adding the bot: five questions, one request at the end (`/api/control-panel/welcome`), then `/play`.

- The answers go to the bot (`setup-save` in `panel_service.py`: usual voice channel, DJ roles, start volume, autoplay, playlist `start`) and into the server settings (`skipMode`, `aiRecommendations`). Skipped questions change nothing.
- The playlist needs Starter, autoplay needs Pro. On smaller plans the page says so.
- Every link to add the bot starts at our own address `/api/auth/discord/login?invite=1`, because only there the browser gets the cookie that belongs to the sign-in. Discord returns to `<NEXT_PUBLIC_URL>/api/auth/discord/callback`, the same redirect URI as for signing in, and the callback goes on to `/welcome?guild=<id>`. That URI has to be registered in the Discord Developer Portal under OAuth2, Redirects; an unregistered one breaks inviting and signing in alike. `NEXT_PUBLIC_INVITE_TO_WELCOME=0` switches the return to `/welcome` off (build-time value).

## Public API v1
Documented for customers on `/developer` (`app/developer/reference.ts`). Routes live in `app/api/v1`, the logic in `lib/api-v1.ts`, tests in `tests/api-v1.test.ts`.

| Call | Scope |
| --- | --- |
| `GET /api/v1/queue` | `queue.read` |
| `POST /api/v1/queue/tracks` with `{"query": "..."}` | `queue.write` |
| `DELETE /api/v1/queue/tracks/{position}` (1 is the next song, optional `?title=`) | `queue.write` |
| `POST /api/v1/player/{action}`: `pause`, `resume`, `skip`, `volume` with `{"volume": 0-200}` | `queue.write` |
| `GET /api/v1/history` | `queue.read` |
| `POST /api/v1/webhooks/test` | `integrations.manage` |

- Authentication: `Authorization: Bearer vb_...`, a token from the Control Panel (`?view=api`). The token decides the server. Only its SHA-256 hash is stored. Disabled, leaked and expired tokens get 401.
- Plan: Pro or higher, checked on every call.
- Limit: 100 calls per minute and token (`lib/rate-limit.ts`, Redis, in memory while Redis is away), on top of the limit per IP address in `proxy.ts`.
- Errors: `{"error": {"code": "...", "message": "..."}}`.
- Calls go to the bot through `callGuildAction` (`POST /guild/{guildId}/{action}` of the status API), like the Control Panel. The person who created the token counts as the requester.
- Use is written to `api_token_events`: changes always, reads once per ten minutes, token and route.

## Key APIs
- `/api/dashboard/*` and `/api/control-panel/*` for analytics, plan enforcement, routing, and audit trails.
- `/api/concierge` (user-facing) and `/api/bot/concierge` (bot bridge).
- `/api/bot/server-settings`, `/api/bot/events`, `/api/bot/queue-sync`, `/api/bot/success-pod`, `/api/bot/scale-contact` for bot bridges and durable queue sync.

See `docs/architecture.md` for end-to-end data flow and `docs/deployment.md` for compose tips.
