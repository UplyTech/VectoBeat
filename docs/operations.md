# Operations Runbook

Day-2 guidance for keeping the bot and control panel healthy.

## Releases & rollouts
- Build images directly from `frontend/Dockerfile` and `bot/Dockerfile`; avoid ad-hoc Dockerfiles so Compose stays truthful.
- Run `python3 scripts/validate_env.py`, `npm run test:server-settings`, and regenerate command docs (`python scripts/generate_command_reference.py`) before tagging.
- The database is migrated when the container of the website starts, see below.

## Deploys

`deploy.yml` runs for every change on `main` once CI has passed there, and by hand for `main` or a tag on it. In this order, and it ends at the first step that fails:

1. The commit is on `main`, and `.env` (secret `VECTOBEAT_ENV`) holds what is needed to start.
2. Both images are built on GitHub's machine and sent to the server. The old version is still running.
3. `.github/scripts/deploy-database.sh` writes a backup into the Docker volume `vectobeat-backups` and runs the migration with it in a database that is thrown away afterwards. Nothing is ever deleted from the volume, so look at its size now and then: `docker run --rm -v vectobeat-backups:/b alpine ls -lh /b`.
4. The new version starts. If it does not become healthy, the images from before start again.

This repository is public, so the workflow runs on a machine of GitHub, like all others here, and never on a runner of our own. It builds the images there and reaches the Docker on the server over SSH. The settings go straight into the containers; no file with them stays on the server.

Secrets, in the environment `production` or for the whole repository:

| Name | Content |
| --- | --- |
| `VECTOBEAT_ENV` | the whole `.env` of production |
| `DEPLOY_SSH_HOST` | address of the server |
| `DEPLOY_SSH_USER` | user for deploys, below `vectobeat-deploy` |
| `DEPLOY_SSH_KEY` | private key of this user, without a passphrase |
| `DEPLOY_SSH_HOST_KEY` | the line in `/etc/ssh/ssh_host_ed25519_key.pub` on the server. Without it a deploy ends, because it could not tell our server from another one. |
| `DEPLOY_SSH_PORT` | only if SSH does not listen on 22 |

Once on the server, as root:

```bash
useradd --create-home --shell /bin/sh --groups docker vectobeat-deploy
install -d -m 700 -o vectobeat-deploy -g vectobeat-deploy /home/vectobeat-deploy/.ssh
ssh-keygen -t ed25519 -N "" -C vectobeat-deploy -f /root/vectobeat-deploy
echo "restrict,command=\"docker system dial-stdio\" $(cat /root/vectobeat-deploy.pub)" > /home/vectobeat-deploy/.ssh/authorized_keys
chown vectobeat-deploy: /home/vectobeat-deploy/.ssh/authorized_keys
cat /root/vectobeat-deploy                # DEPLOY_SSH_KEY
cat /etc/ssh/ssh_host_ed25519_key.pub     # DEPLOY_SSH_HOST_KEY
rm /root/vectobeat-deploy /root/vectobeat-deploy.pub
```

The key opens Docker and no shell. Whoever has it can still do everything on the server, because Docker can, so it belongs nowhere but in that secret. The addresses of GitHub's machines change, so the SSH port has to be reachable from outside.

To load a backup: `docker run --rm -v vectobeat-backups:/b alpine cat /b/<file> | gunzip | mysql -h <host> -u <user> -p <database>`, into an empty database.

## Database: migrations

`frontend/scripts/migrate.mjs` runs in the container before the website. It applies the files in `frontend/prisma/migrations` that are missing and then starts the website. If a step fails, the website does not start, nothing after that step runs, and the deploy workflow goes back to the image before.

It runs inside the container and not as a service of its own, because the old container is already stopped at that moment. Outside of Compose: stop old frontend instances before `npx prisma migrate deploy`, not after (no rolling deploy across a migration). Some migrations act on the data present when they run; old code still serving would create data the migration never sees. Several instances starting together are fine: one migrates, the others wait.

Look first, change nothing:

```bash
docker compose run --rm frontend node scripts/migrate.mjs --check
```

### A database from version 2.3.4 or earlier

Those versions ran `prisma db push` at every start and noted nothing. The script recognises this by the missing entry of the first migration and does three things: one last `prisma db push`, without permission to lose data, then it marks `20261231200000_baseline` as applied, then it runs everything after it. `20261231210000_first_values` repeats the data steps that production never ran: shortened IP addresses, no query strings in page views, no spare codes from before the hashes, and sessions from before 20 November 2026 end. What each step is for is written in the file.

If `db push` refuses because data would be lost, it names table and column. Decide what to do with them, change them by hand, and start again.

### Backup before a migration

The deploy workflow makes one by itself. When you deploy by hand, make one before every deploy that brings a new folder in `frontend/prisma/migrations`. Only add backups, never overwrite an older one:

```bash
set -o pipefail
file="vectobeat-$(date +%Y%m%d-%H%M%S).sql.gz"
mysqldump --single-transaction --routines --no-tablespaces -h <host> -u <user> -p vectobeat | gzip > "$file" && gzip -t "$file" && sha256sum "$file"
```

### Going back

- Migrations only go forward. The image before works with the newer database as long as a migration only adds, which is the rule for ours.
- Exception: images up to 2.3.4 run `prisma db push` at the start. That would want to remove newer tables, refuses, and the website does not come up. To go back that far, load the backup from before the deploy into an empty database and point `DATABASE_URL` at it.
- A migration that stopped half way: read the error, repair it by hand, then `npx prisma migrate resolve --applied <name>` or `--rolled-back <name>` from a checkout of `frontend/`.

### A new migration

Change the file in `prisma/schema/`, run `npm run db:migrate:dev` against a local database, read the SQL, and commit both. CI builds the database from the migrations on MySQL and MariaDB, compares it with the schema and tests the way from `db push` (`.github/scripts/database-check.sh`).

## Redis

All keys lie below `vectobeat:`, and so does the channel. In a shared Redis VectoBeat needs one limited user, for `REDIS_USERNAME` and `REDIS_PASSWORD`:

```
ACL SETUSER vectobeat on ><password> ~vectobeat:* &vectobeat:* +@all -@admin -@dangerous +info
```

- Older versions had no prefix. The bot renames the keys it knows at its first start and notes that in `vectobeat:storage:moved`. A user limited to the prefix cannot see the old ones, so start the new version once with the old rights and limit the user afterwards. Without old data the order does not matter.
- Playlists, schedule, rules and options of servers have a second copy in the table `bot_records`, because a shared Redis with `allkeys-lru` may throw keys away. The bot compares both at its start, sends changes a few seconds later and fetches what is missing before it is used. If neither place answers, a command says so instead of working with an empty list. Favorites, own greetings and personal statistics are only in Redis; the privacy policy says so.
- Going back to an image without the prefix: it does not see the renamed keys. Stop the bot, then

```bash
redis-cli --scan --pattern 'vectobeat:*' | while read -r key; do redis-cli RENAMENX "$key" "${key#vectobeat:}"; done
redis-cli DEL storage:moved vectobeat:storage:moved
```

## Restarts & scaling
- Frontend and bot are safe to restart independently; queue snapshots are persisted in the durable queue-sync store and mirrored to `/api/bot/queue-sync`.
- For horizontal scaling, ensure Redis/MySQL are externalised and session storage is sticky; AutoShardedBot will redistribute guilds automatically.
- Toggle chaos/scaling experiments under Team, Settings, Operation (`CHAOS_ENABLED`, `SCALING_ENABLED`) and tail `bot/logs` for outcomes. `/settings` commands in Discord use the same caps and branding as the control panel.

## Monitoring
- Scrape bot metrics on `:3052/metrics` (enable with `METRICS_ENABLED=true`); dashboards live in `docs/grafana/`.
- Inspect control-panel metrics/logs via your APM; key endpoints `/api/dashboard/analytics`, `/api/control-panel/*`, `/api/concierge`, `/api/bot/*` should stay under your latency SLOs.
- Queue sync durability: check `redis` keys/TTL (or your MySQL durable store) and confirm `/api/dashboard/analytics` matches recent socket events. Telemetry webhooks emit when `QUEUE_TELEMETRY_ENABLED=true`.

## Backups & data safety
- Take regular MySQL backups (subscriptions, concierge requests, audit logs) and verify restore with a staging compose stack.
- Redis is not only a cache: favorites, own greetings and personal statistics exist nowhere else. Back it up (`appendonly yes` or RDB) and do not flush it.
- Back up the volume `website-uploads` (pictures of the blog from the team area). Without Docker the folder is `frontend/uploads/blog`, or `BLOG_UPLOAD_DIR`.
- Keep `bot/data/` under volume/backups if you store analytics or histories there in your deployment.

## Incidents & troubleshooting
- Quick triage lives in `docs/troubleshooting.md`.
- Security findings should be cross-referenced with `docs/security/threat-model.md` and `docs/security/secure-coding-guidelines.md`.
- If queue sync or telemetry stalls, verify `QUEUE_SYNC_ENDPOINT`/`QUEUE_TELEMETRY_ENDPOINT` and control-panel API keys, then replay queue snapshots with queue commands or refresh the Status API feed in the UI.

## Client address behind Cloudflare and Traefik
- Rate limits (proxy, cancellation button) and the shortened sign-in IP use `resolveRateLimitIp` in `frontend/lib/client-ip.ts`.
- Traefik appends the address it saw to `X-Forwarded-For`; `TRUSTED_PROXY_HOPS` (default 1) is the number of own proxies that do so.
- When Cloudflare proxies the domain, set `TRUST_CLOUDFLARE=true`. The app then takes `CF-Connecting-IP` only if the address Traefik saw lies in the Cloudflare ranges (`CLOUDFLARE_RANGES`, from cloudflare.com/ips-v4 and /ips-v6, read 19.11.2026). Requests that reach Traefik directly keep the address Traefik saw, so a forged header has no effect. Check the ranges on every release.
- Without `TRUST_CLOUDFLARE` every Cloudflare edge counts as one client. The cancellation button still works for everyone, because its limits only stop mails, never the declaration.

## Kündigungen über den Kündigungsbutton (§ 312k BGB)
Jede Erklärung von `/vertraege-kuendigen` landet in `contract_cancellations`. Eine Einzelmail mit Referenz `K-…` bekommt der Support für Adressen mit Konto oder Stripe-Kunde; alle übrigen Erklärungen (unbekannte Adresse, Client über dem Limit, Support-Kontingent leer) stehen in der stündlichen Sammelmeldung „Kündigungen ohne Einzelkopie“ (`support_notified_at` leer heißt: noch nicht gemeldet). Die eingegebene Adresse bekommt eine Eingangsbestätigung mit festem Text. Gehört sie zu einem Konto (`user_contacts`) oder einem Stripe-Kunden, enthält die Mail den Link „Kündigung zum Laufzeitende bestätigen“ (7 Tage, einmalig). Der Link öffnet nur eine Seite mit Knopf; erst der Klick (POST) setzt das System bei allen aktiven oder trialing Abos, deren Stripe-Kunden-E-Mail oder Konto-E-Mail passt, `cancel_at_period_end` und schickt das Enddatum; `confirmed_at` und `cancelled_subscriptions` zeigen das Ergebnis. Für alle Erklärungen ohne Klick oder ohne Treffer prüft der Support so:

1. **Zuordnen.** Das Stripe-Abo suchen: über die angegebene Discord-ID, die E-Mail-Adresse und den Vertrag (Plan, Server).
2. **Abgleichen.** `cancel_at` (bzw. „zum Periodenende kündigen“) nur setzen, wenn die Angaben zu den Kontodaten passen. Es muss mindestens eins zutreffen:
   - Die angegebene E-Mail-Adresse ist die Kontaktadresse des Kontos (`user_contacts.email`) oder die E-Mail des Stripe-Kunden.
   - Die Discord-ID ist die des Abo-Inhabers, und der Inhaber hat die Kündigung über seine Konto-Adresse bestätigt.
3. **Rückfragen.** Passt nichts eindeutig, nichts am Abo ändern. Stattdessen an die Konto-Adresse des Inhabers schreiben (nie an die eingegebene Adresse) und um Bestätigung bitten. Die Frist läuft ab Eingang der Erklärung. Bestätigt der Inhaber, gilt der Eingangszeitpunkt der Erklärung.
4. **Bestätigen.** Den Endtermin nach AGB § 7 immer an die Konto-Adresse des Inhabers schicken, mit der Referenz.
5. **Widerspruch.** Meldet sich der Inhaber auf den automatischen Hinweis („nicht du?“), die Erklärung als nicht vom Inhaber stammend vermerken und nichts ändern.

Ein erkanntes Konto (Discord-ID oder E-Mail-Adresse in `user_contacts`) bekommt automatisch einen neutralen Hinweis an seine Konto-Adresse, wenn sie von der eingegebenen Adresse abweicht. Die Support-Mail nennt, wie das Konto erkannt wurde.

### Zuordnung beim Bestätigungslink (Restrisiko)

Der Link beendet Abos von Stripe-Kunden mit dieser E-Mail und von Konten, deren Kontaktadresse (`user_contacts.email`, von Discord verifiziert) passt. Ein Stripe-Kunde, der zu einem Konto gehört (`metadata.discordId`), zählt nur, wenn dieses Konto genau diese verifizierte Konto-Adresse hat; sonst wird nichts gekündigt und die Support-Mail nennt den Kunden. Stripe-Kunden ohne `discordId` (Altbestand) zählen über ihre Stripe-E-Mail; deren Adresse kann unverifiziert sein. Restrisiko: Wer so eine Adresse besitzt, kann diese Abos zum Laufzeitende beenden. Abmilderung: Die Mail mit dem Enddatum geht zusätzlich an eine abweichende Konto-Adresse, und der Inhaber kann widersprechen. Damit Kunden ihre E-Mail nicht selbst ändern: In der Live-Portalkonfiguration von Stripe (Einstellungen → Billing → Kundenportal) unter „Kundeninformationen“ das Ändern der E-Mail-Adresse abschalten. Solange `PAYMENTS_ENABLED` aus ist, nutzt die App ohnehin eine eigene Konfiguration ohne `customer_update`.

### Mail-Kontingente und Missbrauchsschutz

Je Stunde gelten getrennte Töpfe (`lib/cancellation-rate-limit.ts`): 60 Mails an Adressen mit Konto oder Stripe-Kunde, 15 an unbekannte Adressen, 60 Einzelkopien an den Support, je eine Sammelmeldung und eine Warnung. Dazu 3 Mails je Empfänger in 24 Stunden und 5 Erklärungen je Client in 10 Minuten. Kommen mehr als 300 Erklärungen je Stunde von Clients über ihrem Limit, speichert die App jede weitere davon nur kompakt (Freitext auf 200 Zeichen gekürzt, kein Link, keine Mail, Kanal `page_limit`), schreibt einen Fehler ins Log und schickt höchstens einmal je Stunde die Warnung „viele Kündigungen von gesperrten Clients“. Clients unter ihrem Limit sind davon nie betroffen; angenommen wird sie nach § 312k trotzdem, und die Sammelmeldung listet sie. Die Zähler liegen in Redis, mit denselben Variablen wie der Bot: `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_DB`, `REDIS_CA_PATH` (TLS) oder `REDIS_URL`. Fällt Redis aus, zählt jede Instanz für sich; das Log meldet das einmal je Ausfall. Ist der Topf für echte Kunden leer, schreibt die App einen Fehler ins Log und schickt höchstens einmal je Stunde die Warnung „Kontingent für Kündigungsbestätigungen erschöpft“. Dann: Zugriffe prüfen und die fehlenden Eingangsbestätigungen aus `contract_cancellations` (`confirmation_channel = page_limit`) nachsenden.

**Cloudflare-Rate-Limit (am Rand, vor der App):** Security → WAF → Rate limiting rules, eine Regel:
- Ausdruck: `(http.request.method eq "POST" and starts_with(http.request.uri.path, "/api/contract-cancellation"))`
- Zählung je IP (`ip.src`), Schwelle 10 Anfragen in 1 Minute, Aktion „Block“ für 10 Minuten (im Free-Plan: Zeitraum 10 Sekunden, Schwelle 3, Block 10 Sekunden).
- Antwort: Standard (429). Die Erklärung selbst ist durch die App-Grenzen schon gespeichert; die Regel schützt nur vor Massenanfragen.
- Voraussetzung, damit die App die echte IP sieht: `TRUST_CLOUDFLARE=true` (siehe `lib/client-ip.ts`).
