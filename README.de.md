<p align="center"><img src="assets/images/logo.png" alt="Logo von VectoBeat" width="180"></p>

# VectoBeat

Musikbot für Discord mit einem Control Panel im Browser, gebaut mit Python, discord.py, Lavalink v4 und Next.js. Kostenlos nutzbar, und jeder kann den Code lesen.

[![VectoBeat auf deinen Server holen](https://img.shields.io/badge/Bot%20Invite-Add%20VectoBeat-5865F2?logo=discord&logoColor=white)](https://discord.com/api/oauth2/authorize?client_id=1435859299028172901&permissions=274914724864&scope=bot%20applications.commands%20identify)
[![CI](https://github.com/UplyTech/VectoBeat/actions/workflows/ci.yml/badge.svg)](https://github.com/UplyTech/VectoBeat/actions/workflows/ci.yml)
[![Security](https://github.com/UplyTech/VectoBeat/actions/workflows/security.yml/badge.svg)](https://github.com/UplyTech/VectoBeat/actions/workflows/security.yml)
[![Lizenz: Elastic 2.0](https://img.shields.io/badge/License-Elastic%202.0-0A0A0A)](LICENSING.md)
[![Eintrag bei DiscordBotList](https://img.shields.io/badge/DiscordBotList-View%20Listing-ff3366?logo=discord&logoColor=white)](https://discordbotlist.com/bots/vectobeat)
[![Unser Discord-Server](https://img.shields.io/badge/Discord-Join%20Support-5865F2?logo=discord&logoColor=white)](https://discord.gg/RkZWWHW9hk)

[Website](https://vectobeat.uplytech.de/?lang=de) · [Bot holen](https://discord.com/api/oauth2/authorize?client_id=1435859299028172901&permissions=274914724864&scope=bot%20applications.commands%20identify) · [English](README.md)

![Der Player im Control Panel: Cover, Fortschritt, Knöpfe und daneben der Liedtext](frontend/public/shots/panel-player-de.webp)

**Such dir deinen Teil:** [Ich will Musik auf meinem Server](#ich-will-musik-auf-meinem-server) · [Ich kenne mich mit Bots nicht aus](#ich-kenne-mich-mit-bots-nicht-aus) · [Ich entscheide für eine Community oder Firma](#ich-entscheide-für-eine-community-oder-firma) · [Ich betreibe es selbst](#ich-betreibe-es-selbst) · [Ich schreibe Code](#ich-schreibe-code) · [Ich nutze Tastatur oder Screenreader](#ich-nutze-tastatur-oder-screenreader)

## Ich will Musik auf meinem Server

1. [Hol den Bot](https://discord.com/api/oauth2/authorize?client_id=1435859299028172901&permissions=274914724864&scope=bot%20applications.commands%20identify) und wähle deinen Server.
2. Geh in einen Sprachkanal.
3. Tippe `/spielen` und den Namen eines Liedes.

Alle im Kanal hören dasselbe Lied zur selben Zeit. `/warteschlange` zeigt, was als Nächstes kommt, und `/hilfe` findet den richtigen Befehl für das, was du vorhast. Die Namen der Befehle richten sich nach der Sprache deines Discord. Alle mit Beispielen: [vectobeat.uplytech.de/commands](https://vectobeat.uplytech.de/commands?lang=de).

Admins bekommen ein [Control Panel](https://vectobeat.uplytech.de/control-panel) im Browser: Player, Warteschlange, Playlists, Zeitplan, Rechte, Statistik.

| Warteschlange | Statistik |
| --- | --- |
| ![Warteschlange im Control Panel mit Cover, Titel und wer das Lied hinzugefügt hat](frontend/public/shots/panel-queue-de.webp) | ![Statistik im Control Panel mit Diagrammen der letzten Wochen](frontend/public/shots/panel-stats-de.webp) |

## Ich kenne mich mit Bots nicht aus

Ein Bot ist ein Mitglied deines Servers, das ein Programm ist. Zum Einladen brauchst du das Recht „Server verwalten“. Danach sprichst du mit ihm über Befehle: Tippe `/`, und Discord zeigt dir, was es gibt.

- [Von der Einladung zum ersten Lied](https://vectobeat.uplytech.de/guide/first-song?lang=de)
- [Der Bot ist da, aber ich höre nichts](https://vectobeat.uplytech.de/guide/no-sound?lang=de)
- [Wörter erklärt](https://vectobeat.uplytech.de/glossary?lang=de)
- Hängst du trotzdem fest? Frag in den [Discussions](https://github.com/UplyTech/VectoBeat/discussions) oder auf [unserem Discord-Server](https://discord.gg/RkZWWHW9hk). Dumme Fragen gibt es nicht.

## Ich entscheide für eine Community oder Firma

- **Kosten:** Der kostenlose Plan läuft nicht ab. Starter, Pro und Enterprise gelten je für einen Server: [was in welchem Plan steckt](https://vectobeat.uplytech.de/pricing?lang=de).
- **Daten:** Was gespeichert wird, warum und wie lange, steht in der [Datenschutzerklärung](https://vectobeat.uplytech.de/privacy). Die persönliche Musik-Statistik ist aus, bis jemand sie einschaltet.
- **Rechte:** Der Bot verlangt nur die Rechte, die er nutzt, [jedes einzeln erklärt](https://vectobeat.uplytech.de/permissions?lang=de).
- **Zuverlässigkeit:** Aktueller Zustand und Zahlen vom laufenden Bot auf der [Statusseite](https://vectobeat.uplytech.de/status?lang=de).
- **Nichts versteckt:** Der ganze Code liegt hier. Du darfst ihn lesen und ändern und eine Kopie für dich betreiben. Öffentlicher Betrieb braucht eine [Lizenz](LICENSING.md).
- **Musikquellen:** Die wählt der Betreiber. YouTube ist von Haus aus aus, weil die Nutzungsbedingungen das Abspielen durch Bots nicht erlauben.

## Ich betreibe es selbst

Auf deinem Computer und im eigenen Netz läuft es sofort, für einen Discord-Server. Für eine öffentliche Kopie brauchst du eine [Lizenz](LICENSING.md), ihr Schlüssel kommt in die `.env` ([docs/licence.md](docs/licence.md)).

Du brauchst MySQL 8.4 oder MariaDB, Redis, einen [Lavalink-v4-Server](docs/INSTALL_LAVALINK.md), Docker und eine Anwendung im [Entwicklerportal von Discord](https://discord.com/developers/applications).

```bash
cp .env.example .env              # eine Datei für Website und Bot, zum Start reicht der erste Abschnitt
python3 scripts/validate_env.py   # sagt, was fehlt
docker compose up -d --build --wait
```

`docker-compose.yml` ist die Datei unseres eigenen Servers: Sie erwartet die externen Netze `db` (mit den Hosts `mysql` und `redis`) und `proxy` (Traefik). Alles nach dem ersten Start stellst du im Control Panel unter Team, Einstellungen ein.

Die technische Doku ist auf Englisch:

- [Einrichten](docs/deployment.md), [Einstellungen](docs/settings.md), [Betrieb und Backup](docs/operations.md), [Fehlersuche](docs/troubleshooting.md)
- [Was du im Auge behalten solltest](docs/observability/metrics.md), [Redis und Warteschlangen](docs/queue_sync.md), [weitere Bots für mehr Sprachkanäle](docs/extra_bots.md)

### Eine Version prüfen

Jeder Tag `v*` baut beide Images. Zur Version gehören `SHA256SUMS`, die SLSA-Herkunft und Signaturen. Lade ihre Dateien neben [`release-signing.pub`](release-signing.pub):

```bash
# die Signatur von UplyTech, mit dem öffentlichen Schlüssel aus diesem Repository
base64 -d SHA256SUMS.sig > SHA256SUMS.sig.der
openssl dgst -sha256 -verify release-signing.pub -signature SHA256SUMS.sig.der SHA256SUMS
sha256sum --check SHA256SUMS
docker pull "$(cat bot.digest)"

# oder mit cosign, hier für eine Version vom Tag v3.0.0
cosign verify "$(cat bot.digest)" --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --certificate-identity https://github.com/UplyTech/VectoBeat/.github/workflows/release.yml@refs/tags/v3.0.0
```

## Ich schreibe Code

| Ordner | Was drin ist |
| --- | --- |
| [`bot/`](bot) | Der Bot: Python 3.14, discord.py, Lavalink ([Doku](docs/bot.md)) |
| [`frontend/`](frontend) | Website, Control Panel und API: Next.js, Prisma ([Doku](docs/frontend.md)) |
| [`e2e/`](e2e), [`load/`](load) | Browsertests und Lasttest ([Doku](docs/testing.md)) |
| [`docs/`](docs/README.md) | Alles andere: Aufbau, Betrieb, Sicherheit |

```bash
cd frontend && npm ci && npx prisma generate && npm run lint && npm run type-check && npm test
cd bot && pip install --require-hashes -r requirements-dev.txt && pytest -q
```

- [Anleitung zum Mitmachen](CONTRIBUTING.md) und [Verhaltensregeln](.github/CODE_OF_CONDUCT.md)
- [Aufbau](docs/architecture.md), [Liste aller Befehle](docs/command_reference.md), [Änderungen](CHANGELOG.md)
- [REST-API und Webhooks](https://vectobeat.uplytech.de/developer?lang=de) für eigene Werkzeuge
- Übersetzen geht ohne Code: [vectobeat.uplytech.de/translate](https://vectobeat.uplytech.de/translate?lang=de)

![Wie Discord, der Bot, Lavalink, die Website, MySQL und Redis verbunden sind](assets/images/system-architecture.png)

## Ich nutze Tastatur oder Screenreader

Unser Ziel ist WCAG 2.2, Stufe AA. Eine automatische Prüfung (axe) läuft über jede Art von Seite und jeden Teil des Control Panels, in der Breite von Computer und Handy.

- Der erste Tab führt am Menü vorbei. Im Player des Control Panels zeigt „Tastatur“ im Menü die Kürzel.
- Wer im System weniger Bewegung eingestellt hat, bekommt hier ruhige Seiten.
- Die Seiten funktionieren bei 400 % Zoom, ohne seitlich zu scrollen.
- Nachrichten des Bots enthalten ihren Inhalt als Text, nicht nur in Bildern.

Was unseres Wissens noch nicht geht, steht in [docs/accessibility.md](docs/accessibility.md). Steht dir etwas im Weg, [sag es uns](https://github.com/UplyTech/VectoBeat/issues/new/choose). Das zählt als Fehler.

## Sicherheit

Sicherheitslücken bitte vertraulich melden, nie in einem öffentlichen Issue: [SECURITY.md](SECURITY.md). Jede Änderung läuft durch Typen, Lint, Tests, Build und Browsertests. Die Historie wird nach Geheimnissen durchsucht, Pakete und Images nach bekannten Lücken, und Actions sind auf Commits festgelegt. Wie wir bei der [OpenSSF Scorecard](https://github.com/UplyTech/VectoBeat/actions/workflows/scorecard.yml) stehen, Punkt für Punkt: [docs/security/openssf.md](docs/security/openssf.md).

## Lizenz

Copyright (c) 2021-present UplyTech. [Elastic License 2.0](LICENSE). In einfachen Worten, auf Englisch: [LICENSING.md](LICENSING.md).

Lesen, ändern und für sich selbst betreiben ist frei. Öffentlicher Betrieb braucht eine Lizenz von UplyTech, und wer damit Geld verdient, gibt 25 % dieses Umsatzes ab. Name und Logo gehören nicht dazu. [Lizenz anfragen](https://vectobeat.uplytech.de/licence).
