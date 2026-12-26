# Bot Runtime Overview

The Discord bot is built on `discord.py` with Lavalink for audio transport. It shares the root `.env` with the control panel and is containerised via `bot/Dockerfile` (root build context).

## Stack
- Python 3.12, `discord.py` AutoShardedBot
- Lavalink v4 for playback (WebSocket + REST)
- Redis for queue snapshots/history and autoplay hints; MySQL for concierge/success pod/automation bridges via the control panel
- Prometheus metrics on `:3052`, Status API on `:3051`
- Queue sync publisher + telemetry webhook emitter, analytics export buffer, automation audit, concierge/success pod/scale contact services

## Running locally
```bash
cd bot
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
set -a && source ../.env && set +a
python -m src.main
```
Requires Lavalink, Redis, and MySQL (use `docker compose up` from the repo root to start dependencies).

## Languages
Every text a user sees is written in English in the code, as `t("Nothing is playing right now.", lang)`. The English text is the key, `bot/src/locales/<language>.json` maps it to the translation. English is used wherever a translation is missing.

- Which language: the one chosen with `/settings language`, otherwise the user's Discord language for private answers and the server's for public messages, otherwise English. Command names stay English.
- New language: `python -m src.utils.i18n template fr` (run in `bot/`) writes `src/locales/fr.json` with every text and empty values. Fill them in, put the name of the language into `@language` and restart the bot. No code changes.
- After changing texts: run `template de` again to add the new keys (translations are kept), then `python -m src.utils.i18n check`. It lists missing, unused and too long texts and wrong `{placeholders}` per language.
- Texts kept in a constant are wrapped in `mark("…")` and passed to `t` later. For numbers use `tn("{count} song", "{count} songs", number, lang)`.

## Commands as a chat message
The music commands also work as a normal message: `!play Queen`, `!skip`, `!np`, or with a mention, `@VectoBeat play Queen`. All names and short forms are in [command_reference.md](command_reference.md) and on the last page of `/help`. `!search` and `!lyrics` have no slash command.

- The slash commands do the work (`bot/src/utils/message_interaction.py` gives them the message in the shape of an interaction). DJ roles, plan limits and texts are therefore the same.
- The answer is a reply in the language of the server. What only the user would see after a slash command deletes itself after 15 seconds, or once its buttons stop working. The bot needs `Send Messages` and `Embed Links` in the channel.
- Every server has `!`. An own prefix (`customPrefix`) comes with the Starter plan; without the plan it is `!` again. `prefixEnabled` switches the commands off for a server, mentions included.
- Unknown words get no answer, because other bots use `!` too. Only while the bot is in a voice channel does one typo in a known command (`!skpi`) get a short hint.
- Rules for single slash commands under Server Settings > Integrations are kept by Discord and do not apply to chat messages. Whoever needs them switches `prefixEnabled` off.

### Reading messages
This needs the privileged Message Content Intent (Discord Developer Portal, Bot). The bot asks Discord for it at startup. If it is missing, the bot starts anyway, writes `Only slash commands work` to the log and reads no messages. `BOT_MESSAGE_CONTENT=false` does the same on purpose; empty means the value in `bot/config.yml` (`true`).

Messages from bots and webhooks, and all that do not look like a command, are dropped at once. No message is logged or kept, discord.py's message cache is off. As with a slash command, the search text of `!play` stays in the search cache for a while and the name of a saved playlist is stored with it.

## Skip by vote
`/voteskip` is free for every server. The song is skipped once more than half of the listeners in the bot's voice channel have voted, bots excluded; others join in with the button "Skip too".

- People with a DJ role or the `Manage Server` or `Administrator` permission skip at once. On a server without DJ roles everyone may use `/skip`, but `/voteskip` still holds a vote.
- Votes count for the current song only, and only while the voter stays in the voice channel.
- The bot keeps no members in memory, so it asks Discord which listeners are bots. If Discord does not answer in time, an unknown account counts as a listener.

### Who may skip
The setting `skipMode` (Control Panel, Queue; also question 2 on `/welcome`) applies to `/skip`, `/voteskip`, the skip button and team members in the Control Panel. People who manage the server may always skip.

| Value | Effect |
| --- | --- |
| `auto` | Default. DJ roles decide; without one everyone may use `/skip`. `/voteskip` works. |
| `everyone` | Everyone may use `/skip`, even if there are DJ roles. |
| `vote` | `/skip` counts as a vote. DJs skip at once. |
| `dj` | Only DJ roles, `/voteskip` is closed too. Without a DJ role only admins are left. |

## Tests & quality
- Type check: `scripts/typecheck.sh` (pyright strict)
- Pytest sanity checks live under `bot/tests/`
- Scenario harness with mock Lavalink:
  ```bash
  python scripts/run_scenarios.py bot/tests/scenarios/basic_queue.yaml
  ```

## Deployment
- Containerised via `bot/Dockerfile`; invoked from the root `docker-compose.yml` (context `.` so assets/config are available).
- Config file `bot/config.yml` is mounted by Compose; Lavalink credentials come from `.env`.
- Metrics are exposed at `http://<host>:3052/metrics`; status at `http://<host>:3051/status`.

## Bot ↔ Control Panel bridges
- `/api/bot/server-settings` powers `/settings` commands, branding, queue caps, routing, and plan-aware AI recommendations.
- `/api/bot/queue-sync` receives queue snapshots (snapshot vs. realtime depending on tier).
- `/api/bot/events` and `/api/bot/automation-actions` capture audit/automation outcomes.
- `/api/bot/concierge`, `/api/bot/success-pod`, `/api/bot/scale-contact` handle concierge and success-pod lifecycles.

See `docs/architecture.md` for the full topology and `docs/deployment.md` for compose guidance.
