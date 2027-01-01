# Development

Both parts read one `.env` in the root of the repository. Copy `.env.example` and fill in the first section.

## What has to run

`docker-compose.yml` describes the server and holds neither database nor Redis nor Lavalink. For your own machine there is a file of its own:

```bash
docker compose -f docker-compose.dev.yml up -d
```

It starts MySQL, Redis and Lavalink, reachable only from your computer. These values belong to it:

```bash
DATABASE_URL=mysql://root:local@127.0.0.1:3306/vectobeat
REDIS_HOST=127.0.0.1
REDIS_PASSWORD=vectobeat-dev
LAVALINK_HOST=127.0.0.1
LAVALINK_PASSWORD=vectobeat-dev
```

Which music sources Lavalink may use is set in its own configuration: `docs/INSTALL_LAVALINK.md`.

A licence is not needed for this. Without one, the bot plays on one server and the website answers in your own network: `docs/licence.md`.

## Website

```bash
cd frontend
npm ci
set -a && source ../.env && set +a
npm run db:migrate        # creates the tables
npm run dev               # http://localhost:3050
```

- Before a commit: `npm run lint`, `npm run type-check`, `npm test`.
- After a change to `prisma/schema/`: `npm run db:migrate:dev`. More in `docs/operations.md`.
- New texts always in English and German: `text({ en, de })`, then `npm run i18n -- extract`. More in `docs/translations.md`.

## Bot

```bash
cd bot
python -m venv .venv && source .venv/bin/activate
pip install --require-hashes -r requirements-dev.txt
set -a && source ../.env && set +a
python -m src.main
```

- Before a commit: `pytest -q`, and `../scripts/typecheck.sh`.
- Play through a scene without Discord: `python scripts/run_scenarios.py bot/tests/scenarios/basic_queue.yaml`.
- After a new command: `python scripts/generate_command_reference.py`.
- New packages go into `requirements.in`, then `bash scripts/lock_bot.sh`.

All tests, also those in the browser and under load: `docs/testing.md`.
