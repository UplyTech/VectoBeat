# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `/voteskip`: listeners vote to skip the current song, by command or with the button "Skip too". More than half of the listeners are needed, DJs and admins skip at once. Free on every plan.
- `/welcome`: after adding the bot, five short questions set up the server: usual voice channel, who may skip, volume, first music and what happens after the last song.
- Commands as a chat message: `!play`, `!skip`, `!np` and 21 more, or `@VectoBeat play`. They follow the same DJ roles and plan limits as the slash commands. `!search` lists songs to pick from, `!lyrics` shows the lyrics. An own prefix comes with the Starter plan, `prefixEnabled` switches them off for a server.
- `BOT_MESSAGE_CONTENT`: without the Message Content Intent the bot starts anyway and only slash commands work.
- Setting "Who may skip": everyone, by vote or only the DJ roles. Without a choice nothing changes.

### Changed

- Four plans instead of six: Free (€0), Starter (€6.99), Pro (€14.99) and Enterprise on request. Pro now includes full automation, predictive analytics and audit exports from the former Growth plan; Enterprise includes everything from the former Scale plan. Stored `growth` subscriptions count as Pro, `scale` as Enterprise; Stripe subscriptions and stored rows are not changed.
- Enterprise has no Stripe price and no checkout any more. `STRIPE_PRICE_GROWTH_*`, `STRIPE_PRICE_SCALE_*` and `STRIPE_PRICE_ENTERPRISE_*` are gone.
- CI, security, quality and Scorecard workflows run in pinned container images on the organisation's own runner; there are no pull-request builds.
- Releases are built from a `v*` tag, the images are pushed to GHCR and their digests are signed together with `SHA256SUMS` and an in-toto SLSA provenance statement (`release-signing.pub`).
- Deployment is a manual `docker compose` run on the own runner behind the host Traefik; the runtime configuration comes from the environment secret `VECTOBEAT_ENV`. The SSH and root-password deploy and `deploy.sh` are gone.
- `docker-compose.yml` uses the host networks `proxy` and `db`, the entry point `websecure` and the certificate resolver `le`; bot data lives in a named volume.
- Container base images: `node:22-alpine` for the control panel, `python:3.12-alpine3.22` for the bot.
- Bot dependency minimums raised (discord.py 2.7.1, aiohttp 3.14.3, aiofiles 25.1.0, PyYAML 6.0.3, redis 8.1.0).
- Control panel dependencies updated to close the open Dependabot advisories that have a compatible fix.

### Fixed

- Saved playlists and the listening history for autoplay can be loaded again. Before, every stored song was rejected.
- Music started in the Control Panel uses the volume of the server, and the bot finds the voice channel with people in it.
- A volume set for a server is no longer overridden by the shared default.
- With two-factor sign-in, people reach the page they wanted after entering the code.
- `/profile set-volume` works again. Before, it always failed.
- `/timeshift` jumps to the given position instead of the beginning.
- `/membership checkout`, `/playlist sync` and `/timeshift` stop after an error message instead of carrying on.
- `/skip`, `/voteskip` and the skip button of the Control Panel go to the next song when the current one is on repeat. Repeat stays on for the new song.
- `/play` says why it can't start, for example "Join a voice channel first", instead of failing.
- `/replay` appears in the DJ log.
- Unexpected errors in slash commands are logged, and the user gets a short private message. Before, there was no answer at all.
- `/success` commands work for Enterprise servers. Before, only the exact plan id `scale` was accepted.
- The bot image now contains `plan-capabilities.json`, and the bot finds it there. Before, every server fell back to the free plan inside the container.
- Copyright notice: `NOTICE` and the footer read "UplyTech", the footer year range is computed at runtime.

### Removed

- GitHub-hosted workflows `build.yml`, `test.yml`, `codeql.yml`, `release-drafter.yml` and the composite actions under `.github/actions/`. Their checks live in `ci.yml` and `security.yml`; CodeQL needs GitHub Advanced Security on a private repository, Release Drafter runs on pull-request events.

## [2.3.4]

Control panel and bot as of the import into the UplyTech organisation.
