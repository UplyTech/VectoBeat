# Architecture

Two programs belong to VectoBeat: the bot and the website with the Control Panel. Both run as containers on one server in Germany, described in `docker-compose.yml`, and share one `.env`.

![How Discord, the bot, Lavalink, the website, MySQL and Redis are connected](../assets/images/system-architecture.png)

| Part | What it does | Code |
| --- | --- | --- |
| Bot | Slash commands, playing, queue, schedules, quiz and everything else in Discord. Python with discord.py. | `bot/` |
| Website and Control Panel | All pages, sign-in with Discord, payment, team area, public API. Next.js with Prisma. | `frontend/` |
| Lavalink | Fetches the songs and sends the sound to Discord. Runs on its own (`docs/INSTALL_LAVALINK.md`), the addresses are entered in the Control Panel. | none |
| MySQL or MariaDB | Everything that has to last. | `frontend/prisma/schema.prisma` |
| Redis | What changes every second, and messages between bot and website. | none |
| Traefik | Takes the visitors, handles TLS and passes them on. Belongs to the server and not to this repository. | none |

## Who talks to whom

- **Discord and bot**: gateway and REST of Discord. Sound goes from Lavalink straight to Discord.
- **Bot to website**: `/api/bot/*`, with `CONTROL_PANEL_API_KEY`. The bot fetches the settings of every server there, and sends its queue, its status and what it has counted. Playlists, schedules and the like are kept by the website as well (`/api/bot/records`).
- **Website to bot**: the status interface (`GET /status` with `STATUS_API_KEY`) and the player in the Control Panel.
- **Stripe to website**: one webhook (`docs/deployment.md`).
- **UplyTech API**: optional and switched off by default (`docs/uplytech-api.md`). Without it VectoBeat works completely by itself.

Without the website the bot goes on with the settings it got last. Without the bot the website stays up and says on `/status` that the bot is away.

## Where to read on

- Settings and secrets: [`settings.md`](./settings.md)
- Deploys, database, backups: [`operations.md`](./operations.md)
- What is kept for how long: [`caching.md`](./caching.md)
- Threats and how they are met: [`security/threat-model.md`](./security/threat-model.md)
