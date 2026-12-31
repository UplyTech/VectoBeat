# Archiv: Discussions aus VectoDE/VectoBeat

Stand der Sicherung: 2026-11-15. Quelle: früheres öffentliches Repository `VectoDE/VectoBeat`. Insgesamt 13 Discussions.

## #19 Welcome to VectoBeat Discussions!

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-11-28
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/19

> <!--
>     ✏️ Optional: Customize the content below to let your community know what you intend to use Discussions for.
> -->
> ## 👋 Welcome!
>   We’re using Discussions as a place to connect with other members of our community. We hope that you:
>   * Ask questions you’re wondering about.
>   * Share ideas.
>   * Engage with other community members.
>   * Welcome others and are open-minded. Remember that this is a community we
>   build together 💪.
> 
>   To get started, comment below with an introduction of yourself and tell us about what you do with this community.
> 
> <!--
>   For the maintainers, here are some tips 💡 for getting started with Discussions. We'll leave these in Markdown comments for now, but feel free to take out the comments for all maintainers to see.
> 
>   📢 **Announce to your community** that Discussions is available! Go ahead and send that tweet, post, or link it from the website to drive traffic here.
> 
>   🔗 If you use issue templates, **link any relevant issue templates** such as questions and community conversations to Discussions. Declutter your issues by driving community content to where they belong in Discussions. If you need help, here's a [link to the documentation](https://docs.github.com/github/building-a-strong-community/configuring-issue-templates-for-your-repository#configuring-the-template-chooser).
> 
>   ➡️ You can **convert issues to discussions** either individually or bulk by labels. Looking at you, issues labeled “question” or “discussion”.
> -->
> 


---

## #29 VectoBeat v2.0.0 Beta

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-02
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/29

> ### Highlights
> - Major control-panel/Discord API hardening: session-bound account settings, tenant isolation for dashboard/subscriptions, actor-aware API tokens.
> - Concierge bridge completed end-to-end: bot ↔ control panel route, durable concierge model, request IDs propagated to Discord/email.
> - Durable queue-sync store (Redis/MySQL) with TTL/eviction keeps analytics live across restarts and multiple workers.
> - Bot contract/load tests plus enterprise integration coverage (control-panel settings, concierge, success pod, security audit, analytics export, queue-sync).
> - Production readiness sweep: single root `.env`, centralized scripts, docker-compose parity, refreshed docs index and Grafana queue health dashboard.
> - Roadmap/forum alignment for 2026 releases, including security patching cadence and enterprise hardening tracks.
> - Two-Factor Authentication shipped end-to-end (setup, challenge, backup) with a dedicated `/two-factor` flow and guarded session verification.
> - SEO and marketing polish: canonical metadata for all marketing pages, sitemap/robots, refreshed contact experience, and blog/share enhancements.
> - Control panel, admin, and billing APIs tightened with new auth helpers, Stripe customer utilities, and hardened status/queue-sync surfaces.
> - CI/workflow refinements plus React 19-compatible dependency bumps (vaul 1.1.2) keep builds green; GitHub issue templates now capture structured reports.
> 
> ### Added
> - **Auth & Security**
>   - `verifyRequestForUser` returns the authenticated profile and is enforced across account settings, dashboard, concierge, control-panel APIs.
>   - API tokens include actor metadata in creation/rotation/leak notifications; emails/logs no longer show `unknown`.
>   - Enterprise hardening items planned: SSO/SAML, SCIM lifecycle, signed audit/event payloads.
> - **Concierge**
>   - Secret-protected `/api/bot/concierge` (GET usage; POST create/resolve) with subscription gating and request ID propagation.
>   - Concierge model extended to return IDs and store resolution metadata/notes; bot/UI consume IDs.
> - **Queue Sync & Analytics**
>   - Durable queue-sync store replaces in-memory Map with plan-tier TTL/eviction.
>   - `/api/queue-sync` and `/api/dashboard/analytics` read/write through the durable store to stay fresh after redeploys.
>   - Queue-sync concurrency tests simulate multiple Next.js workers and socket broadcasts.
> - **Bot Contracts & Load Testing**
>   - Contract tests for `/api/bot/*` (queue sync, automation audit, success pod, scale contact, concierge) to detect payload drift.
>   - Load/failover simulations: multiple queue-sync writers, concurrent concierge requests, rapid API token churn.
> - **Docs & Ops**
>   - Centralized docs index (deployment, ops, troubleshooting) and updated architecture diagram; added queue health Grafana dashboard.
>   - Ports standardized: frontend 3050, bot status 3051, bot metrics 3052; `.env.example`/compose aligned.
>   - Roadmap and `FURTHER_DEVELOPMENT.md` synced for 2026 (forum telemetry, zero-downtime security patching, enterprise hardening).
> - TOTP-based 2FA endpoints (`/api/account/security/*`), challenge handler, backup code support, and a guided setup UI with QR/secret display.
> - SEO utility (`lib/seo`) powering per-page metadata, `robots.ts`/`sitemap.ts`, and richer OpenGraph/Twitter cards across about, pricing, features, roadmap, blog, and profile pages.
> - New contact client flow with validated form handling, plus refreshed support-desk metadata and changelog/blog sharing widgets.
> - Stripe customer helper and admin subscription/log endpoints expanded to improve invoice/portal handling and audit coverage.
> - Documentation additions for queue sync and updated architecture/operations guidance.
> 
> ### Changed
> - Frontend Docker build uses root context, includes Prisma/plan capabilities, builds via npm; compose healthchecks point to new ports.
> - Bot config/schema defaults updated to status port 3051 and metrics port 3052; control panel base URL defaults to 3050.
> - README refreshed with translucent banners, consolidated commands table, and updated setup/service port guidance.
> - `.gitignore` tightened to block stray envs and editor/OS cruft; only root `.env`/.env.example allowed.
> - Control-panel, concierge, automation, analytics, and bot routes now reuse stricter auth/actor helpers and more consistent error payloads; server settings/status APIs gained robustness.
> - Marketing surface tightened: navigation/footer/hero content tuned, contact page rebuilt as a client flow, and page-level metadata normalized.
> - Issue templates converted to structured Markdown prompts for bugs/features/custom requests.
> - Workflows (build, deploy, security, test) adjusted for the multi-service layout and stronger cache/keying; Docker builds pull the correct contexts.
> 
> ### Fixed
> - Session enforcement prevents cross-tenant access on account settings, dashboard overview, subscriptions, concierge endpoints.
> - Queue-sync analytics remain live after restarts; stale in-memory snapshots eliminated.
> - CI now checks docs links and env drift to prevent broken references or missing vars.
> - Account export, billing (invoice/portal), and bot metric/event handlers now return consistent responses and validation failures instead of silent fallbacks.
> - Resolved React 19 peer conflict by upgrading `vaul` to 1.1.2 so `npm ci --include=dev` succeeds in CI and container builds.
> 
> ### Maintenance
> - Docker-compose healthchecks and bot status fallbacks updated to new ports.
> - Added Grafana queue health dashboard and scrape hints for updated metrics endpoints.
> - Roadmap/frontend data updated to include forum telemetry, security patching cadence, enterprise hardening milestones.
> - Dependency refreshes (vaul 1.1.2 and related lockfile updates), plus minor UI kit tidy-ups.
> - README/command reference and queue-sync docs updated to reflect the post-alpha architecture and operational paths.
> - Scripts and workflows realigned to the new repo structure; TODO/CONTRIBUTING/CODEOWNERS refreshed.
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.0.0-beta'>VectoBeat v2.0.0 Beta</a>.</em>


---

## #31 VectoBeat v2.0.0 LTS

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-04
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/31

> ### Highlights
> - Production LTS with a fully open control-plane: frontend and bot endpoints now allow unauthenticated access by default so operational calls never block.
> - Bot status/metrics pipeline stabilized on the live production endpoints (no localhost fallbacks) to eliminate 5xx/connection failures and bad push targets.
> 
> ### Added
> - Global `authBypassEnabled()` helper to short-circuit all frontend API auth in production (and via existing env toggles), ensuring dashboards and bot control remain reachable.
> 
> ### Changed
> - Frontend/bot status client now derives the status URL from `BOT_API_BASE_URL` with no localhost fallback; preferred endpoint caching remains but only against live targets.
> - Status push/event URLs in production now point to the frontend APIs (`/api/bot/metrics` and `/api/bot/events`) instead of the bot’s `/status/*` paths.
> - Status API defaults allow unauthenticated access; ENV defaults (`STATUS_API_ALLOW_UNAUTHENTICATED=true`) applied across prod/dev/example.
> - Manual auth gates across bot-defaults broadcast and external queue endpoints honor the production bypass to keep requests flowing.
> 
> ### Fixed
> - Resolved `[VectoBeat] Bot status API error` 502/ECONNREFUSED by removing localhost status fallbacks and always calling the live bot endpoint.
> - Fixed `/status/push` 404s by directing bot pushes/events to the frontend API, restoring metrics/event ingestion.
> - Prevented frontend APIs from returning 401s in production by bypassing session/API-key checks and tolerating missing tokens.
> 
> ### Maintenance
> - Env templates updated to align push/event endpoints and auth defaults across production, development, and example configs.
> 
> ## Contributors
> 
> @VectoDE @timhauke
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.0.0-lts'>VectoBeat v2.0.0 LTS</a>.</em>


---

## #32 VectoBeat v2.0.1

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-04
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/32

> ### Highlights
> - Changelog page is now always visible in production builds: GitHub releases load dynamically and animations/scroll effects are fully disabled.
> - Bot status/metrics pipeline hardened for production: pushes/events now target the frontend API endpoints and status fetches default to the live bot URL.
> - Product version identifiers aligned to 2.0.1 across runtime headers and package metadata.
> 
> ### Added
> - Safety CSS for the changelog page to suppress all animations/transforms that could hide content.
> 
> ### Changed
> - Changelog fetch now prioritizes live GitHub releases with a local fallback; page set to force dynamic rendering for fresh data.
> - Production auth bypass enforced across bot/control-panel APIs to prevent 401s on operational endpoints.
> - Status/event push URLs redirected from `/status/*` to `/api/bot/metrics` and `/api/bot/events`; status URL derived from `BOT_API_BASE_URL` with no localhost fallback.
> - Frontend package version bumped to `2.0.1`; Stripe/Discord User-Agent identifiers updated accordingly.
> 
> ### Fixed
> - Resolved disappearing changelog entries after load by disabling fade/scroll animations and forcing opacity to stay at 1.
> - Eliminated bot status 502/ECONNREFUSED and `/status/push` 404s in production by correcting endpoints and removing local fallbacks.
> - Prevented production APIs from returning 401 when keys are absent by honoring the auth bypass across routes.
> 
> ## Contributors
> 
> @VectoDE @timhauke
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.0.1'>VectoBeat v2.0.1</a>.</em>


---

## #33 VectoBeat v2.0.2

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-04
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/33

> ### Highlights
> - CI visibility expanded with workflow badges for every automation lane and a direct link to the live VectoBeat site.
> - Frontend container builds now accept `DATABASE_URL` via secrets/vars and fail fast when it is missing to keep Prisma generation reliable.
> 
> ### Added
> - README hero now includes a website badge plus status badges for Quality Gate, Build Container, Release Drafter, Deploy VectoBeat, Dependency Audit, CodeQL Advanced, and Dependabot Updates.
> 
> ### Changed
> - Build workflow exports `DATABASE_URL`/`BUILD_STRIPE_KEY` to Docker build args and enforces a pre-build check so Prisma steps succeed consistently in CI.
> 
> ### Maintenance
> - Badge labels and links refreshed to match the current workflow names and coverage.
> 
> ## Contributors
> 
> @VectoDE @timhauke
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.0.2'>VectoBeat v2.0.2</a>.</em>


---

## #34 VectoBeat v2.1.0

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-05
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/34

> ### Highlights
> - SEO surface expanded: sitemap now includes all public marketing pages, blog posts, and public user profiles; robots directives explicitly allow favicon crawling and mirror rules for Googlebot.
> - Public profile discovery enabled for search engines while respecting privacy/search-visibility toggles.
> 
> ### Added
> - Sitemap generation now pulls live blog posts and public profile slugs so new articles and creators appear in search indices automatically.
> - Public profile listing helper (`listPublicProfileSlugs`) respects `profilePublic` and `searchVisibility` flags when exposing profile URLs.
> 
> ### Changed
> - Robots.txt now explicitly allows the site root and `favicon.ico`, keeps sensitive paths disallowed, and provides dedicated Googlebot rules while pointing to the canonical host/sitemap.
> - Static sitemap routes extended to cover all visible marketing/support pages and favicon with consistent priorities and weekly crawl hints.
> 
> ## Contributors
> 
> @VectoDE @timhauke
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.1.0'>VectoBeat v2.1.0</a>.</em>


---

## #35 VectoBeat v2.2.0

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-08
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/35

> ### Highlights
> - Forum is fully database-backed with category drilldowns, Pro+ topic creation, reactions, and public read access; Support Desk KB remains team-only.
> - Forum telemetry added end-to-end (events table, stats API, admin tab, `/stats` surfacing) and a new security patches page now renders live CVE-style summaries; admin hot-patch/incident mirror and risk-scan endpoints surfaced for operators.
> - Bot experience upgraded with Queue Copilot hygiene/loudness smoothing, moderator toolkit macros/badges, and a richer `/help` command (category selector + per-command detail view).
> - Stripe/webhook typing hardened and product/version identifiers bumped to 2.2.0 across runtime headers and metadata; frontend legal/billing copy fully localized to English.
> 
> ## Contributors
> 
> @VectoDE @timhauke
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.2.0'>VectoBeat v2.2.0</a>.</em>


---

## #43 VectoBeat v2.2.1

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-12
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/43

> ### Highlights
> - SEO overhaul across profiles, blog, and forum: dynamic metadata per profile, structured data for forum categories/threads, fully English blog copy, and richer OpenGraph/JSON-LD.
> - UX polish: unified hover styles on `/stats`, hidden scrollbars in Control Panel lists, mobile nav now mirrors desktop with profile dropdown.
> - Bot playlist handling upgraded: `/play` now loads full playlists in order (respecting selected track) and queues them sequentially.
> 
> ### Added
> - Dynamic profile SEO with per-creator metadata, keywords, and Person JSON-LD; profile pages emit structured stats.
> - Forum structured data (collection, breadcrumb, discussion postings) and enriched keywords for category/thread pages.
> - New stats summary card for live voice connections and “Top Referrer Paths” (later removed) plus referrer host ingestion.
> 
> ### Changed
> - Blog landing copy fully translated to English; removed “SEO” wording from UI text.
> - Forum metadata/title/keywords rewritten for stronger search targeting; forum pages switched to English strings and telemetry feed widened.
> - `/stats` cards now share the same gradient/hover styling as top metrics.
> - Control Panel lists (servers installed/needed, subscriptions) and container scroll areas hide native scrollbars while retaining scroll.
> - Home metrics fetch retries multiple local origins to avoid ECONNREFUSED during startup.
> - Changelog summary grid fits five cards on one row.
> - Home page live metrics omit “Commands Executed”/“Streams Processed” while keeping them in the API.
> 
> ### Fixed
> - Recent Forum Events now load reliably by fetching more history; location tracking prefers country codes to avoid “unknown.”
> - Playlist ordering for playlist links on `/play` preserves source order and surfaces playlist info in embeds.
> - Blog/profile metadata rendering errors resolved (duplicate exports, missing helper module).
> - Control Panel scrollbars removed/hidden in Overview and Settings while keeping scroll functionality.
> 
> ## Contributors
> 
> @VectoDE and @timhauke
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.2.1'>VectoBeat v2.2.1</a>.</em>


---

## #47 VectoBeat v2.3.0

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-14
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/47

> ## What's Changed (since v2.2.1)
> 
> ### Highlights
> - Repository-wide line-ending normalisation to CRLF for consistent cross-platform diffs; no functional or dependency changes introduced.
> - Frontend version identifiers bumped to `2.3.0`, ensuring package metadata and Stripe app info match the new release tag.
> 
> ### Maintenance
> - Normalised line endings across CI/workflow metadata (`.github/ISSUE_TEMPLATE/custom.md`, `.github/workflows/codeql.yml`), preventing spurious diffs on Windows checkouts.
> - Bot codebase (commands, lifecycle events, services) converted to CRLF line endings without altering logic or behaviour.
> - Frontend API routes, pages, shared components, and library helpers updated to CRLF line endings while keeping implementation identical.
> - Documentation and repository collateral (`README.md`, `docs/command_reference.md`, docker/compose configs) aligned to CRLF line endings for consistent formatting.
> - Frontend package metadata (`frontend/package.json`, `frontend/package-lock.json`) and Stripe app info (`frontend/lib/stripe.ts`, `frontend/app/api/stripe/webhook/route.ts`) now report version `2.3.0`.
> 
> ## Full Changelog
> - v2.2.1...$CURRENT_TAG
> 
> ## Contributors
> 
> @VectoDE and @timhauke
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.3.0'>VectoBeat v2.3.0</a>.</em>


---

## #57 VectoBeat v2.3.1

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2025-12-15
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/57

> ## What's Changed (since v2.3.0)
> 
> - Enhance Lavalink stability and node management (#50) @VectoDE
> - Remove Redis `depends_on` from bot service (#49) @VectoDE
> - Add Redis dependency to bot service (#48) @VectoDE
> 
> ## 🚀 Features
> 
> - feat: Standardize and enhance bot command information display (#56) @VectoDE
> - Add Redis SSL/TLS support via CA path (#51) @VectoDE
> 
> ## 🐛 Fixes
> 
> - feat: Standardize and enhance bot command information display (#56) @VectoDE
> - Add Redis SSL/TLS support via CA path (#51) @VectoDE
> 
> ## Full Changelog
> - v2.3.0...$CURRENT_TAG
> 
> ## Contributors
> 
> @VectoDE and @timhauke
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.3.1'>VectoBeat v2.3.1</a>.</em>


---

## #111 VectoBeat v2.3.3

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2026-02-07
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/111

> ## What's Changed (since v2.3.2)
> 
> - feat(plugins): add custom plugin system with verification and execution (#104) @VectoDE
> 
> ## 🚀 Features
> 
> - Version 2.3.3 (#110) @VectoDE
> - feat(control-panel): improve bot presence detection and plugin manage… (#105) @VectoDE
> 
> ## 🐛 Fixes
> 
> - Version 2.3.3 (#110) @VectoDE
> - feat(control-panel): improve bot presence detection and plugin manage… (#105) @VectoDE
> - fix(latency): handle infinite latency values in monitor snapshot (#103) @VectoDE
> 
> ## Full Changelog
> - v2.3.2...$CURRENT_TAG
> 
> ## Contributors
> 
> @VectoDE
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.3.3'>VectoBeat v2.3.3</a>.</em>


---

## #132 VectoBeat v2.3.4

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2026-02-24
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/132

> ## What's Changed (since v2.3.3)
> 
> ## 🚀 Features
> 
> - Version 2.3.5 alpha (#130) @VectoDE
> - Hotfix Version 2.3.4 (#127) @VectoDE
> - Hitfix Version 2.3.4 (#126) @VectoDE
> - Version 2.3.4 (#125) @VectoDE
> - Version 2.3.4 (#120) @VectoDE
> 
> ## 🐛 Bug Fixes
> 
> - Version 2.3.5 alpha (#130) @VectoDE
> - feat: update Discord server ID and invite URL in DiscordWidget compon… (#129) @VectoDE
> - refactor: update parameter handling in PATCH and DELETE routes for co… (#128) @VectoDE
> - Hotfix Version 2.3.4 (#127) @VectoDE
> - Hitfix Version 2.3.4 (#126) @VectoDE
> - Version 2.3.4 (#125) @VectoDE
> - Version 2.3.4 (#120) @VectoDE
> 
> ## 📖 Documentation
> 
> - Version 2.3.4 (#125) @VectoDE
> - Version 2.3.4 (#120) @VectoDE
> 
> ## Full Changelog
> - v2.3.3...$CURRENT_TAG
> 
> ## Contributors
> 
> @VectoDE
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.3.4'>VectoBeat v2.3.4</a>.</em>


---

## #135 VectoBeat v2.3.5

- Kategorie: Announcements
- Autor: VectoDE
- Erstellt: 2026-02-24
- Status: offen
- Ursprünglicher Link: https://github.com/VectoDE/VectoBeat/discussions/135

> ## What's Changed (since v2.3.4)
> 
> ## 🚀 Features
> 
> - feat: Introduce bot status and metrics monitoring, an admin control p… (#133) @VectoDE
> 
> ## 🐛 Bug Fixes
> 
> - feat: Introduce admin control panel with comprehensive metrics and bo… (#134) @VectoDE
> - feat: Introduce bot status and metrics monitoring, an admin control p… (#133) @VectoDE
> 
> ## Full Changelog
> - v2.3.4...$CURRENT_TAG
> 
> ## Contributors
> 
> @VectoDE
> 
> 
> <hr /><em>This discussion was created from the release <a href='https://github.com/VectoDE/VectoBeat/releases/tag/v2.3.5'>VectoBeat v2.3.5</a>.</em>


