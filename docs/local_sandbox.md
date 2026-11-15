# Local Sandbox

Es gibt kein Compose für den lokalen Betrieb. `deploy/compose.yaml` ist für server-main gebaut (externe Netze `apps` und `db`, `env_file` unter `/opt/uplytech-secrets/`, MySQL und Redis aus dem Stack `db`) und startet lokal nicht. Siehe `docs/deployment.md`.

## Lokal arbeiten
1. Eigene MySQL- und Redis-Instanzen sowie einen Lavalink-Knoten bereitstellen (zum Beispiel einzelne Container mit `docker run`; Lavalink-Konfiguration: `deploy/lavalink/application.yml` mit gesetztem `LAVALINK_SERVER_PASSWORD`).
2. `.env` im Repo-Root aus `.env.example` anlegen (Discord-Token, Datenbank, Redis, Lavalink-Passwort, Stripe nur im Testmodus).
3. Starten:
   - Bot: `cd bot && set -a && source ../.env && set +a && python -m src.main`
   - Frontend: `cd frontend && npm run dev` (lauscht auf `http://localhost:3060`)
4. Ports lokal wie im Betrieb: Frontend 3060, Bot-Status `http://localhost:3061/status`, Metriken `http://localhost:3052/metrics`, Lavalink 2333.
