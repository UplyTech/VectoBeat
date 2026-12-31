# Deployment Guide

VectoBeat ships with a single `docker-compose.yml` at the repository root that builds exactly two service images: `frontend/Dockerfile` and `bot/Dockerfile` using the repository root as build context. Everything else (MySQL, Redis, Lavalink) is pulled as images from Docker Hub/GHCR. Keep all environment variables in the root `.env` so both services stay in sync in every environment.

## One-time setup
- Copy `.env.example` to `.env` in the repo root and fill in the first section. Everything else can wait and is entered in the Control Panel (`docs/settings.md`). Do **not** create per-service `.env` files; CI fails if it finds any.
- The music server (Lavalink) is entered under Team, Settings, Music.
- Run `python3 scripts/validate_env.py` from the repo root to catch missing variables before a release.

## Local & staging with Compose
```bash
docker compose up -d --build
docker compose logs -f frontend bot
```
- Compose automatically loads the root `.env`, mounts `bot/config.yml`, and maps `bot/data` for persistence. Both images use the repo root as context so `plan-capabilities.json`, assets, and Prisma schema are available; `frontend/Dockerfile` runs `npm ci`, `prisma generate`, and `next build` automatically.
- Use an override file (e.g. `docker-compose.override.yml`) to tune CPU/memory reservations without touching the base file.
- If you change the schema, write a migration: `cd frontend && npm run db:migrate:dev`. The container applies it at its start (`docs/operations.md`).

## Production
- Build/push images from CI with the same Dockerfiles referenced by `docker-compose.yml`; avoid per-env Dockerfiles to reduce drift.
- Provide a production `.env` through your orchestrator/secret store; it must hold the first two sections of `.env.example`. The third is only read at the first start.
- For high-availability setups, run Redis/MySQL as managed services and point the bot/front end at those hosts via `.env`.
- Enable `METRICS_ENABLED=true` for the bot and scrape `:3052/metrics`; pipe frontend metrics/logs into your APM of choice.

- `NEXT_PUBLIC_URL`, `NEXT_PUBLIC_DISCORD_CLIENT_ID`, `NEXT_PUBLIC_DISCORD_SERVER_ID`, `NEXT_PUBLIC_INVITE_TO_WELCOME`, `NEXT_PUBLIC_PRICING_CURRENCY` and `CSP_IMG_SOURCES` are written into the pages when the image is built. Compose takes them from `.env`, `release.yml` from the variables of the repository. A change needs a new image.
- `TRUSTED_PROXY_HOPS` is the number of proxies that add to `X-Forwarded-For`. Traefik alone: `1`. With the proxy of Cloudflare in front of it, keep `1` and set `TRUST_CLOUDFLARE=true`: the address of the visitor then comes from `CF-Connecting-IP`, but only if the address Traefik saw belongs to Cloudflare. To check it, sign in from a phone without Wi-Fi: under Account, Security the entry must show the shortened address of the phone and not one of Cloudflare or `172.x`.

## Health & smoke checks
- Frontend: `/` (healthcheck baked into Compose) and `/api/dashboard/overview` (auth required) once sessions are seeded.
- Bot: `GET /health` for the check of the container, `GET /status` with `STATUS_API_KEY` for everything else (mapped to port `3051`), plus Grafana dashboards in `docs/grafana/`.
- After upgrades, run the smoke flow in `docs/troubleshooting.md#smoke-checklist` against a fresh compose stack to confirm parity with the marketing site.

## Stripe webhook
- Register exactly one endpoint in Stripe (test and live mode): `https://vectobeat.uplytech.de/api/webhooks/stripe`.
- Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed`.
- The signing secret of that endpoint goes into `STRIPE_WEBHOOK_SECRET`.
- Events it needs: `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `invoice.paid`, `invoice.payment_failed`. The handler asks Stripe for the present state each time and answers 500 when Stripe is away, so that the event comes again.
- Failed payments (Settings, Billing): let Stripe try again for two weeks, send its reminder mails, and cancel the subscription afterwards. Until then a server keeps its plan, at most 28 days after the last message from Stripe (`PAYMENT_GRACE_DAYS` in `lib/db.ts`, § 15 of the terms).
- Changing a plan happens in the customer portal: allow "Customers can switch plans" there and add the four prices of Starter and Pro. A server with a running plan gets no second checkout.
- `/api/stripe/webhook` is only an alias that runs the same handler, so an older registration keeps working. Do not register both, or every event is handled twice.
- After `checkout.session.completed` the handler also schedules the monthly follow-up of yearly plans (Section 309 no. 9 BGB) and sends the contract confirmation (Section 312f BGB). If the schedule cannot be completed, it is released again and the handler answers 500, so Stripe delivers the event again. The same holds for the contract confirmation: it is claimed once per subscription in `contract_confirmations` (primary key), a failed send frees the claim and answers 500.
