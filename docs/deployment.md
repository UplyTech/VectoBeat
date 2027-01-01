# Deployment Guide

One `docker-compose.yml` in the root builds two images: website (`frontend/Dockerfile`) and bot (`bot/Dockerfile`). Database, Redis, Lavalink and Traefik are not in it, they belong to the server.

On our server the workflow `deploy.yml` does all of this by itself: `docs/operations.md`, section Deploys. What follows is for servers of your own.

## Setting it up
- Copy `.env.example` to `.env` in the root and fill in the first section. Everything else can wait and is entered in the Control Panel (`docs/settings.md`). There is only this one `.env`; CI fails when it finds others.
- The networks `proxy` (Traefik) and `db` (MySQL as `mysql`, Redis as `redis`) have to exist.
- `python3 scripts/validate_env.py` names what is missing in `.env`.
- `docker compose up -d --build --wait` builds and starts. The website brings the database up to date before it starts.
- The music server (Lavalink) is entered under Team, Settings, Music.
- For limits of CPU and memory use a `docker-compose.override.yml`.

## Worth knowing
- `NEXT_PUBLIC_URL`, `NEXT_PUBLIC_DISCORD_CLIENT_ID`, `NEXT_PUBLIC_DISCORD_SERVER_ID`, `NEXT_PUBLIC_INVITE_TO_WELCOME`, `NEXT_PUBLIC_PRICING_CURRENCY` and `CSP_IMG_SOURCES` are written into the pages when the image is built. Compose takes them from `.env`, `release.yml` from the variables of the repository. A change needs a new image.
- `TRUSTED_PROXY_HOPS` is the number of proxies that add to `X-Forwarded-For`. Traefik alone: `1`. With the proxy of Cloudflare in front of it, keep `1` and set `TRUST_CLOUDFLARE=true`: the address of the visitor then comes from `CF-Connecting-IP`, but only if the address Traefik saw belongs to Cloudflare. To check it, sign in from a phone without Wi-Fi: under Account, Security the entry must show the shortened address of the phone and not one of Cloudflare or `172.x`.

## Health & smoke checks
- Website: `/`, asked by Compose every 30 seconds.
- Bot: `GET /health` for the check of the container, `GET /status` with `STATUS_API_KEY` for everything else.
- After an update go through the list in `docs/troubleshooting.md#smoke-checklist`.

## Stripe webhook
- Register exactly one endpoint in Stripe (test and live mode): `https://vectobeat.uplytech.de/api/webhooks/stripe`.
- The signing secret of that endpoint goes into `STRIPE_WEBHOOK_SECRET`.
- Events it needs: `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed`. The handler asks Stripe for the present state each time and answers 500 when Stripe is away, so that the event comes again.
- Failed payments (Settings, Billing): let Stripe try again for two weeks, send its reminder mails, and cancel the subscription afterwards. Until then a server keeps its plan, at most 28 days after the last message from Stripe (`PAYMENT_GRACE_DAYS` in `lib/db.ts`, § 15 of the terms).
- Changing a plan happens in the customer portal: allow "Customers can switch plans" there and add the four prices of Starter and Pro. A server with a running plan gets no second checkout.
- `/api/stripe/webhook` is only an alias that runs the same handler, so an older registration keeps working. Do not register both, or every event is handled twice.
- After `checkout.session.completed` the handler also schedules the monthly follow-up of yearly plans (Section 309 no. 9 BGB) and sends the contract confirmation (Section 312f BGB). If the schedule cannot be completed, it is released again and the handler answers 500, so Stripe delivers the event again. The same holds for the contract confirmation: it is claimed once per subscription in `contract_confirmations` (primary key), a failed send frees the claim and answers 500.
