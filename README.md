<p align="center"><img src="assets/images/logo.png" alt="VectoBeat logo" width="180"></p>

# VectoBeat

Discord music bot with a Next.js control panel, built on Python, discord.py and Lavalink v4. Free to use, and everybody can read the code.

[![Add the VectoBeat bot](https://img.shields.io/badge/Bot%20Invite-Add%20VectoBeat-5865F2?logo=discord&logoColor=white)](https://discord.com/api/oauth2/authorize?client_id=1435859299028172901&permissions=274914724864&scope=bot%20applications.commands%20identify)
[![CI](https://github.com/UplyTech/VectoBeat/actions/workflows/ci.yml/badge.svg)](https://github.com/UplyTech/VectoBeat/actions/workflows/ci.yml)
[![Security](https://github.com/UplyTech/VectoBeat/actions/workflows/security.yml/badge.svg)](https://github.com/UplyTech/VectoBeat/actions/workflows/security.yml)
[![License: Elastic 2.0](https://img.shields.io/badge/License-Elastic%202.0-0A0A0A)](LICENSING.md)
[![Listing on DiscordBotList](https://img.shields.io/badge/DiscordBotList-View%20Listing-ff3366?logo=discord&logoColor=white)](https://discordbotlist.com/bots/vectobeat)
[![Our Discord server](https://img.shields.io/badge/Discord-Join%20Support-5865F2?logo=discord&logoColor=white)](https://discord.gg/RkZWWHW9hk)

[Website](https://vectobeat.uplytech.de) · [Add the bot](https://discord.com/api/oauth2/authorize?client_id=1435859299028172901&permissions=274914724864&scope=bot%20applications.commands%20identify) · [Deutsch](README.de.md)

![The player in the Control Panel: cover, progress, buttons and the lyrics next to it](frontend/public/shots/panel-player.webp)

**Find your part:** [I want music on my server](#i-want-music-on-my-server) · [I am new to Discord bots](#i-am-new-to-discord-bots) · [I decide for a community or a company](#i-decide-for-a-community-or-a-company) · [I run it myself](#i-run-it-myself) · [I write code](#i-write-code) · [I use a keyboard or a screen reader](#i-use-a-keyboard-or-a-screen-reader)

## I want music on my server

1. [Add the bot](https://discord.com/api/oauth2/authorize?client_id=1435859299028172901&permissions=274914724864&scope=bot%20applications.commands%20identify) and choose your server.
2. Join a voice channel.
3. Type `/play` and the name of a song.

Everybody in the channel hears the same song at the same time. `/queue` shows what comes next, `/voteskip` lets the listeners decide, and `/help` finds the right command for what you want to do. The names of the commands follow the language of your Discord. All of them with examples: [vectobeat.uplytech.de/commands](https://vectobeat.uplytech.de/commands).

Admins get a [Control Panel](https://vectobeat.uplytech.de/control-panel) in the browser: player, queue, playlists, schedule, rights, statistics.

| Queue | Statistics |
| --- | --- |
| ![Queue in the Control Panel with cover, title and who added each song](frontend/public/shots/panel-queue.webp) | ![Statistics in the Control Panel with charts of the last weeks](frontend/public/shots/panel-stats.webp) |

## I am new to Discord bots

A bot is a member of your server that is a program. You need the right "Manage Server" to invite one. After that you talk to it with commands: type `/`, and Discord shows what there is.

- [From the invite to the first song](https://vectobeat.uplytech.de/guide/first-song)
- [The bot is there, but I hear nothing](https://vectobeat.uplytech.de/guide/no-sound)
- [Words explained](https://vectobeat.uplytech.de/glossary)
- Still stuck? Ask in [Discussions](https://github.com/UplyTech/VectoBeat/discussions) or on [our Discord server](https://discord.gg/RkZWWHW9hk). There are no silly questions.

## I decide for a community or a company

- **Cost:** the free plan has no time limit. Starter, Pro and Enterprise belong to one server each: [what is in which plan](https://vectobeat.uplytech.de/pricing).
- **Data:** what is stored, why and for how long is in the [privacy policy](https://vectobeat.uplytech.de/privacy?lang=en). Personal music statistics are off until somebody switches them on.
- **Rights:** the bot asks only for the rights it uses, [each one explained](https://vectobeat.uplytech.de/permissions).
- **Reliability:** current state and numbers from the running bot on the [status page](https://vectobeat.uplytech.de/status).
- **Nothing hidden:** the whole code is here. You may read and change it, and run a copy for yourself. Public operation needs a [licence](LICENSING.md).
- **Music sources:** the operator chooses them. YouTube is off by default, because its terms do not allow bots to play its music.

## I run it myself

On your computer and in your own network it runs right away, for one Discord server. For a public copy you need a [licence](LICENSING.md), its key goes into `.env` ([docs/licence.md](docs/licence.md)).

You need MySQL 8.4 or MariaDB, Redis, a [Lavalink v4 server](docs/INSTALL_LAVALINK.md), Docker and an application in the [Discord developer portal](https://discord.com/developers/applications).

```bash
cp .env.example .env              # one file for website and bot, the first section is enough to start
python3 scripts/validate_env.py   # says what is missing
docker compose up -d --build --wait
```

`docker-compose.yml` is the file of our own server: it expects the external networks `db` (with the hosts `mysql` and `redis`) and `proxy` (Traefik). Everything after the first start is set in the Control Panel under Team, Settings.

- [Deployment](docs/deployment.md), [settings](docs/settings.md), [operations and backup](docs/operations.md), [troubleshooting](docs/troubleshooting.md)
- [What to watch](docs/observability/metrics.md), [Redis and queues](docs/queue_sync.md), [further bots for more voice channels](docs/extra_bots.md)

### Check a release

Every `v*` tag builds both images. The release carries `SHA256SUMS`, SLSA provenance and signatures. Download its files next to [`release-signing.pub`](release-signing.pub):

```bash
# the signature of UplyTech, with the public key from this repository
base64 -d SHA256SUMS.sig > SHA256SUMS.sig.der
openssl dgst -sha256 -verify release-signing.pub -signature SHA256SUMS.sig.der SHA256SUMS
sha256sum --check SHA256SUMS
docker pull "$(cat bot.digest)"

# or with cosign, here for a release from the tag v3.0.0
cosign verify "$(cat bot.digest)" --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --certificate-identity https://github.com/UplyTech/VectoBeat/.github/workflows/release.yml@refs/tags/v3.0.0
```

## I write code

| Folder | What is in it |
| --- | --- |
| [`bot/`](bot) | The bot: Python 3.14, discord.py, Lavalink ([docs](docs/bot.md)) |
| [`frontend/`](frontend) | Website, Control Panel and API: Next.js, Prisma ([docs](docs/frontend.md)) |
| [`e2e/`](e2e), [`load/`](load) | Browser tests and load test ([docs](docs/testing.md)) |
| [`docs/`](docs/README.md) | Everything else: architecture, operations, security |

```bash
cd frontend && npm ci && npx prisma generate && npm run lint && npm run type-check && npm test
cd bot && pip install --require-hashes -r requirements-dev.txt && pytest -q
```

- [Contributing guide](CONTRIBUTING.md) and [code of conduct](.github/CODE_OF_CONDUCT.md)
- [Architecture](docs/architecture.md), [list of all commands](docs/command_reference.md), [changelog](CHANGELOG.md)
- [REST API and webhooks](https://vectobeat.uplytech.de/developer) for your own tools
- Translations need no code: [vectobeat.uplytech.de/translate](https://vectobeat.uplytech.de/translate)

![How Discord, the bot, Lavalink, the website, MySQL and Redis are connected](assets/images/system-architecture.png)

## I use a keyboard or a screen reader

Our goal is WCAG 2.2, level AA. An automatic check (axe) runs over every kind of page and every part of the Control Panel, at the width of a computer and of a phone.

- The first Tab leads past the menu. In the player of the Control Panel, "Keyboard" in the menu lists the shortcuts.
- Less motion in your system settings means still pages here.
- Pages work at 400 % zoom without scrolling sideways.
- Messages of the bot carry their content as text, not only in pictures.

What we know does not work yet is in [docs/accessibility.md](docs/accessibility.md). If something is in your way, [tell us](https://github.com/UplyTech/VectoBeat/issues/new/choose). That counts as a bug.

## Security

Please report holes in private, never in a public issue: [SECURITY.md](SECURITY.md). Every change goes through types, lint, tests, a build and browser tests. The history is searched for secrets, dependencies and images for known holes, and actions are pinned to commits. How we stand with the [OpenSSF Scorecard](https://github.com/UplyTech/VectoBeat/actions/workflows/scorecard.yml), point by point: [docs/security/openssf.md](docs/security/openssf.md).

## License

Copyright (c) 2021-present UplyTech. [Elastic License 2.0](LICENSE). In plain words: [LICENSING.md](LICENSING.md).

Reading, changing and running it for yourself is free. Public operation needs a licence from UplyTech, and whoever earns money with it passes on 25 % of that revenue. The name and the logo are not included. [Ask for a licence](https://vectobeat.uplytech.de/licence).
