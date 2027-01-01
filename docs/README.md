# VectoBeat Documentation

Welcome to the VectoBeat documentation. This directory contains all the information you need to understand, deploy, and contribute to VectoBeat.

## Index

### Deployment
- [`docs/deployment.md`](./deployment.md): Compose layout, environment loading rules (`.env` at repo root only), production overrides, and Dockerfile boundaries.
- [`docs/settings.md`](./settings.md): Settings in the Control Panel, what stays in `.env`, backup and change of the main key.
- [`docs/licence.md`](./licence.md): Local mode, the licence for public operation, and what it is bound to.
- [`docs/INSTALL_LAVALINK.md`](./INSTALL_LAVALINK.md): Provisioning Lavalink nodes for local and production.
- [`docs/development.md`](./development.md): Running website and bot on your own machine.

### Runtime Overviews
- [`docs/frontend.md`](./frontend.md): Next.js control panel stack, public API v1, dev workflow, tests, and deployment.
- [`docs/bot.md`](./bot.md): discord.py bot runtime, scenarios, metrics, and deployment.
- [`docs/connections.md`](./connections.md): Last.fm, ListenBrainz, Twitch, OBS overlay, Home Assistant, Stream Deck and push messages.
- [`docs/extra_bots.md`](./extra_bots.md): Music in several voice channels at once, and what has to be set up at Discord for it.

### Operations
- [`docs/operations.md`](./operations.md): Day-2 runbook (rollouts, restarts, backups, queue-sync durability, monitoring hooks).
- [`docs/observability/metrics.md`](./observability/metrics.md): Numbers of the bot for Prometheus.
- [`docs/grafana/README.md`](./grafana/README.md): Prebuilt Grafana dashboards for Lavalink and shard health.
- [`docs/security/threat-model.md`](./security/threat-model.md): Threat model and incident-response checkpoints.
- [`docs/queue_telemetry.md`](./queue_telemetry.md): Queue telemetry webhook modes, payloads, and redaction rules.
- [`docs/queue_sync.md`](./queue_sync.md): Queue snapshot publisher payloads, plan gating, and consumer guidance.
- [`docs/community.md`](./community.md): Forum, ideas, achievements, points, profiles, rankings and evenings, and how they are connected to Discord.
- [`docs/blog.md`](./blog.md): The prepared articles, the plan that publishes them, Discord, the weekly mail and the feed.
- [`docs/team.md`](./team.md): Area of the VectoBeat team: roles, tickets, mail, errors, GitHub, alarms, and how to get the keys for them.
- [`docs/uplytech-api.md`](./uplytech-api.md): The optional connection to the UplyTech API: licences, central interface, webhook, events and how to switch it on.
- [`docs/translations.md`](./translations.md): Translations by volunteers, from the page to the language file.
- [`docs/errors.md`](./errors.md): Error reports to Sentry and what is left out of them.
- [`docs/statistics_and_privacy.md`](./statistics_and_privacy.md): What the bot counts, for how long, and how personal statistics work.
- [`docs/performance.md`](./performance.md): Load-testing notes and tuning levers.
- [`docs/testing.md`](./testing.md): All tests, in the browser and under load, and how to run them.
- [`docs/releasing.md`](./releasing.md): A new version from the changelog to the check of its signature.
- [`docs/seo.md`](./seo.md): Languages, sitemap, structured data, `llms.txt`, caching and measuring.
- [`docs/accessibility.md`](./accessibility.md): State, rules for new parts, and the template of the statement.
- [`docs/caching.md`](./caching.md): What is kept, for how long, and what never is.
- [`docs/security/music-rights.md`](./security/music-rights.md): Open questions about music rights, for a lawyer.
- [`docs/security/openssf.md`](./security/openssf.md): Scorecard point by point, and where the project stands on the list for the Best Practices badge.
- [`docs/launch/README.md`](./launch/README.md): Texts for the start, for posts and for GitHub Discussions.

### Troubleshooting
- [`docs/troubleshooting.md`](./troubleshooting.md): Fast triage for invite/authentication issues, Lavalink connectivity, queue-sync drift, and database migration failures.
- [`docs/backend/compliance-export-jobs.md`](./backend/compliance-export-jobs.md): Recovering stuck jobs and validating audit trails.
- [`docs/security/secure-coding-guidelines.md`](./security/secure-coding-guidelines.md): Patterns to keep fixes from regressing.

### Architecture & API Surface
- [`docs/architecture.md`](./architecture.md): The parts of VectoBeat and who talks to whom.
- [`docs/command_reference.md`](./command_reference.md): Generated slash-command catalogue.
- [`docs/analytics.md`](./analytics.md): Dashboard metrics and export behaviours.

If you add a new guide, please link it here to ensure discoverability.
