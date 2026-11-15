# Deployment Guide

VectoBeat läuft auf dem UplyTech-Server (server-main) per Docker Compose. Die Compose-Datei ist `deploy/compose.yaml`; ausgeliefert wird sie über den wiederverwendbaren Workflow `UplyTech/server-main/.github/workflows/deploy-app.yml` (Aufruf in `.github/workflows/deploy.yml`, manuell per `workflow_dispatch`). Es gibt keinen SSH-Zugang aus GitHub und kein Root-Passwort in CI.

## Was Compose enthält und was nicht

| Dienst | Quelle | Port |
|---|---|---|
| `vb-frontend` (Next.js) | gebaut aus `frontend/Dockerfile` | 3060, hinter Traefik unter `https://vectobeat.uplytech.de` |
| `vb-bot` (discord.py) | gebaut aus `bot/Dockerfile` | Status-API 3061, Metriken 3052 (nur intern) |
| `vb-lavalink` (Lavalink v4.2.2 mit Plugin youtube-source) | Image `ghcr.io/lavalink-devs/lavalink` per Digest, Konfiguration `deploy/lavalink/application.yml` | 2333, nur intern |
| MySQL, Redis | **nicht** in dieser Compose-Datei: Stack `db` von server-main (Netz `db`, Hosts `mysql` und `redis`) | 3306, 6379 |
| Traefik, Zertifikate | Stack `traefik` von server-main (Resolver `le`, HTTP-01) | 80, 443 |

Ports einheitlich: Frontend 3060 (auch `npm run dev`), Bot-Status-API 3061, Bot-Metriken 3052, Lavalink 2333.

Das Frontend erreicht den Bot intern über `http://vb-bot:3061`; ein öffentlicher Bot-Host entfällt.

## Was auf dem Server vorbereitet sein muss (Wartungsfenster, nur durch den Inhaber bzw. nach Freigabe)

1. **server-main-Änderungen** (eigener PR dort): MySQL-Konto und Datenbank `vectobeat`, Redis-Zugang nur mit Passwort (der Bot kennt keinen ACL-Benutzernamen, siehe `bot/config.yml` und `REDIS_PASSWORD`), Datenordner, Blackbox-Probe, `PROXIED`-Eintrag. Außerdem darf `secure-headers` nicht mehr global auf jeder Route liegen (sonst `noindex` und Admin-CSP auf der öffentlichen Seite), siehe UplyTech/server-main#63.
2. **Datenordner** für den Bot, Eigentümer UID 10001 (feste UID im `bot/Dockerfile`):
   ```bash
   sudo install -d -m 0750 -o 10001 -g 10001 /srv/uplytech/apps/vectobeat/data
   ```
3. **Secrets** (nur auf dem Server, nie im Repo, nie in GitHub-Secrets):
   ```bash
   APP=vectobeat
   sudo install -d -m 0750 -o root -g deploy /opt/uplytech-secrets/apps/$APP
   sudo install -m 0640 -o root -g deploy /dev/null /opt/uplytech-secrets/apps/$APP/.env
   sudo install -m 0640 -o root -g deploy /dev/null /opt/uplytech-secrets/apps/$APP/lavalink.env
   sudoedit /opt/uplytech-secrets/apps/$APP/.env
   sudoedit /opt/uplytech-secrets/apps/$APP/lavalink.env
   ```
   - `.env`: alle Variablen aus `.env.example`, die für den Betrieb nötig sind (Discord, Datenbank, Redis, Stripe im Testmodus, SMTP, API-Schlüssel). `LAVALINK_PASSWORD` muss mit `LAVALINK_SERVER_PASSWORD` aus `lavalink.env` übereinstimmen. `LAVALINK_NODES` leer lassen.
   - `lavalink.env`: `LAVALINK_SERVER_PASSWORD` (Pflicht). Optional `YOUTUBE_OAUTH_ENABLED`, `YOUTUBE_OAUTH_REFRESH_TOKEN` nur mit Wegwerfkonto und nach rechtlicher Prüfung (UplyTech/VectoBeat#45).
4. **DNS/Cloudflare**: Eintrag `vectobeat.uplytech.de` auf proxied (nach Vorgabe von server-main, `docs/cloudflare.md`).

Erst danach: `gh workflow run deploy.yml -R UplyTech/VectoBeat`. Der Workflow kopiert das Repo nach `/opt/uplytech/apps/vectobeat/src`, baut die Images und startet mit `docker compose up -d --build --remove-orphans --wait`. Der Quellbaum wird bei jedem Lauf ersetzt; persistente Daten liegen deshalb unter `/srv/uplytech/apps/vectobeat`.

Rückweg: `sudo docker compose -p vectobeat down` (Daten bleiben erhalten).

## Prüfung nach dem Deploy
- `sudo docker compose -p vectobeat ps` zeigt alle drei Dienste `healthy`.
- Frontend: `https://vectobeat.uplytech.de/` (Header ohne `X-Robots-Tag: noindex`), Discord-Login, Stripe-Testkauf.
- Bot: online im Testserver, `/status`, `/lavalink`; Bot-Status-API intern `http://vb-bot:3061/status`.
- Prometheus-Scrape des Bots auf `:3052/metrics` (`METRICS_ENABLED=true`), Dashboards in `docs/grafana/`.
- Smoke-Ablauf: `docs/troubleshooting.md#smoke-checklist`.

## Bekannte offene Punkte
- Das Frontend startet mit `npx prisma db push` (Issue #20); Umstellung auf geprüfte Migrationen steht aus.
- Musikquelle YouTube: öffentlicher Betrieb erst nach rechtlicher Prüfung (#45).
- Lokale Entwicklung: siehe `docs/development.md`; es gibt kein Compose mit MySQL/Redis für den lokalen Betrieb.
