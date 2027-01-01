# GitHub Discussions

Texts to copy. First English, then German, both in the same post. Nothing is sent by itself.

## Setting it up

1. Settings, General, Features: switch on **Discussions**. Leave the wiki off. What belongs together stands in `docs/`, where changes can be reviewed.
2. Discussions, the pencil next to Categories:

| Category | Kind | Address must be | What for |
| --- | --- | --- | --- |
| Announcements | Announcement | `announcements` | Versions, failures, dates. Only maintainers write. |
| Q&A | Question / Answer | `q-a` | Questions with an answer that can be marked |
| Ideas | Open-ended | `ideas` | Code, operation, API |
| Show and tell | Open-ended | `show-and-tell` | Evenings, setups, tools |
| FAQ | Announcement | `faq` | The questions that come again and again |
| Knowledge base | Announcement | `knowledge-base` | Installation, operation, error patterns, decisions |

   The forms in `.github/DISCUSSION_TEMPLATE` belong to `q-a`, `ideas` and `show-and-tell`. They only appear if the address of the category is exactly that. Delete "General" and "Polls".
3. Post the texts below. Pin "Welcome", "Rules" and "FAQ".
4. Labels `question` and `enhancement` have to exist under Issues, Labels.

---

## Welcome (Announcements, pinned)

**Title:** Welcome | Willkommen

Hi, good to have you here. VectoBeat is a music bot for Discord with a control panel in the browser. This is the place for everybody who uses it, runs it or builds on it.

- **You have a question?** Look into the FAQ, then ask under Q&A. Mark the answer that helped, so that the next person finds it.
- **Something is broken?** Open an [issue](https://github.com/UplyTech/VectoBeat/issues/new/choose). Security holes never in public: [SECURITY.md](https://github.com/UplyTech/VectoBeat/blob/main/SECURITY.md).
- **You want something new?** For the bot, vote on [vectobeat.uplytech.de/ideas](https://vectobeat.uplytech.de/ideas). For code, operation and API, write under Ideas.
- **You want to help?** [Translate](https://vectobeat.uplytech.de/translate), [test](https://vectobeat.uplytech.de/test) or take an issue: [contributing guide](https://github.com/UplyTech/VectoBeat/blob/main/CONTRIBUTING.md).

Tell us below, if you like: What plays on your server?

*Deutsch*

Hallo, schön, dass du da bist. VectoBeat ist ein Musikbot für Discord mit einem Control Panel im Browser. Hier ist Platz für alle, die ihn nutzen, betreiben oder darauf aufbauen.

- **Du hast eine Frage?** Schau in die FAQ, dann frag unter Q&A. Markiere die Antwort, die geholfen hat, dann findet sie auch der Nächste.
- **Etwas ist kaputt?** Mach ein [Issue](https://github.com/UplyTech/VectoBeat/issues/new/choose) auf. Sicherheitslücken nie öffentlich: [SECURITY.md](https://github.com/UplyTech/VectoBeat/blob/main/SECURITY.md).
- **Du wünschst dir etwas?** Für den Bot stimmst du auf [vectobeat.uplytech.de/ideas](https://vectobeat.uplytech.de/ideas?lang=de) ab. Für Code, Betrieb und API schreib unter Ideas.
- **Du willst mithelfen?** [Übersetzen](https://vectobeat.uplytech.de/translate?lang=de), [testen](https://vectobeat.uplytech.de/test?lang=de) oder ein Issue übernehmen: [Anleitung zum Mitmachen](https://github.com/UplyTech/VectoBeat/blob/main/CONTRIBUTING.md).

Erzähl unten, wenn du magst: Was läuft auf deinem Server?

---

## Rules (Announcements, pinned)

**Title:** Four rules | Vier Regeln

1. **Be kind.** Everybody was new once. The [code of conduct](https://github.com/UplyTech/VectoBeat/blob/main/.github/CODE_OF_CONDUCT.md) applies here too.
2. **Keep secrets secret.** No tokens, no keys, no `.env`, no names or IDs of other people. If a token slipped out, renew it at once. Deleting the post is not enough.
3. **One question, one thread.** With what you want to do, what happens instead and what you have tried.
4. **No advertising, no help with breaking the rules of Discord or of music services.**

What happens otherwise: we ask, then edit or hide the post and say why, and close the door only for people who go on regardless. You think a decision was wrong? Write to support@uplytech.de.

*Deutsch*

1. **Sei freundlich.** Neu war jeder einmal. Die [Verhaltensregeln](https://github.com/UplyTech/VectoBeat/blob/main/.github/CODE_OF_CONDUCT.md) gelten auch hier.
2. **Geheimes bleibt geheim.** Keine Tokens, keine Schlüssel, keine `.env`, keine Namen oder IDs anderer Leute. Ist dir ein Token herausgerutscht, erneuere ihn sofort. Den Beitrag zu löschen reicht nicht.
3. **Eine Frage, ein Thread.** Mit dem, was du vorhast, was stattdessen passiert und was du schon versucht hast.
4. **Keine Werbung, keine Hilfe beim Umgehen der Regeln von Discord oder Musikdiensten.**

Was sonst passiert: Wir fragen nach, dann ändern oder verstecken wir den Beitrag und sagen warum. Ausgesperrt wird nur, wer trotzdem weitermacht. Du hältst eine Entscheidung für falsch? Schreib an support@uplytech.de.

---

## FAQ (FAQ, pinned)

**Title:** Frequent questions | Häufige Fragen

**The bot is in the channel, but I hear nothing.** Three causes cover almost everything: [the guide](https://vectobeat.uplytech.de/guide/no-sound).

**Why is there no music from YouTube?** It is off by default. The terms of YouTube do not allow bots to play its music. Links are looked up on SoundCloud instead.

**What does it cost?** Free has no time limit. The other plans belong to one server each: [prices](https://vectobeat.uplytech.de/pricing).

**May I run it myself?** For yourself, on your computer and in your own network: yes, for one Discord server. You need your own Discord application, MySQL or MariaDB, Redis and Lavalink. In public you need a licence from us, [on request](https://vectobeat.uplytech.de/licence). Whoever earns money with it passes on 25 % of that revenue. The name and the logo are not included.

**In which language does the bot speak?** In that of your Discord, or in the one chosen with `/settings language`. German and English are complete.

**What do you store?** The [privacy policy](https://vectobeat.uplytech.de/privacy?lang=en) says it point by point. `/privacy stats delete` removes your personal statistics.

**Commands do not appear in Discord.** Reload Discord (Ctrl+R). If they are still missing, somebody has to invite the bot again with the link from the website, so that it gets the right `applications.commands`.

*Deutsch*

**Der Bot ist im Kanal, aber ich höre nichts.** Fast immer ist es eine von drei Ursachen: [die Anleitung](https://vectobeat.uplytech.de/guide/no-sound?lang=de).

**Warum gibt es keine Musik von YouTube?** Das ist von Haus aus aus. Die Nutzungsbedingungen von YouTube erlauben Bots nicht, seine Musik abzuspielen. Links werden stattdessen bei SoundCloud gesucht.

**Was kostet es?** Der kostenlose Plan läuft nicht ab. Die anderen gelten je für einen Server: [Preise](https://vectobeat.uplytech.de/pricing?lang=de).

**Darf ich es selbst betreiben?** Für dich selbst, auf deinem Computer und im eigenen Netz: ja, für einen Discord-Server. Du brauchst eine eigene Anwendung bei Discord, MySQL oder MariaDB, Redis und Lavalink. Öffentlich brauchst du eine Lizenz von uns, [auf Anfrage](https://vectobeat.uplytech.de/licence?lang=de). Wer damit Geld verdient, gibt 25 % dieses Umsatzes ab. Name und Logo gehören nicht dazu.

**In welcher Sprache spricht der Bot?** In der deines Discord oder in der, die mit `/settings language` gewählt wurde. Deutsch und Englisch sind vollständig.

**Was speichert ihr?** Die [Datenschutzerklärung](https://vectobeat.uplytech.de/privacy) sagt es Punkt für Punkt. `/privacy stats delete` löscht deine persönliche Statistik.

**Die Befehle tauchen in Discord nicht auf.** Lade Discord neu (Strg+R). Fehlen sie immer noch, muss jemand den Bot noch einmal mit dem Link der Website einladen, damit er das Recht `applications.commands` bekommt.

---

## Installation (Knowledge base)

**Title:** Running VectoBeat yourself | VectoBeat selbst betreiben

1. Create an application in the [Discord developer portal](https://discord.com/developers/applications) and a bot in it. Under OAuth2 add `https://<your address>/api/auth/discord/callback`.
2. Start MySQL or MariaDB, Redis and [Lavalink](https://github.com/UplyTech/VectoBeat/blob/main/docs/INSTALL_LAVALINK.md).
3. `cp .env.example .env` and fill in the first section. `python3 scripts/validate_env.py` says what is missing.
4. `docker compose up -d --build --wait`. The file expects the networks `db` and `proxy`; without Traefik, publish port 3060 in a `docker-compose.override.yml`.
5. Sign in on your website, open Team, Settings, Music and enter your Lavalink server. There is a button to test it.

Everything in detail: [docs/deployment.md](https://github.com/UplyTech/VectoBeat/blob/main/docs/deployment.md).

*Deutsch*

1. Leg im [Entwicklerportal von Discord](https://discord.com/developers/applications) eine Anwendung an und darin einen Bot. Trag unter OAuth2 `https://<deine Adresse>/api/auth/discord/callback` ein.
2. Starte MySQL oder MariaDB, Redis und [Lavalink](https://github.com/UplyTech/VectoBeat/blob/main/docs/INSTALL_LAVALINK.md).
3. `cp .env.example .env` und den ersten Abschnitt ausfüllen. `python3 scripts/validate_env.py` sagt, was fehlt.
4. `docker compose up -d --build --wait`. Die Datei erwartet die Netze `db` und `proxy`; ohne Traefik gibst du Port 3060 in einer `docker-compose.override.yml` frei.
5. Melde dich auf deiner Website an, öffne Team, Einstellungen, Musik und trag deinen Lavalink-Server ein. Zum Testen gibt es einen Knopf.

Alles im Einzelnen: [docs/deployment.md](https://github.com/UplyTech/VectoBeat/blob/main/docs/deployment.md) (Englisch).

---

## Error patterns (Knowledge base)

**Title:** What the error means | Was der Fehler bedeutet

| What you see | What it is | What to do |
| --- | --- | --- |
| "Database not migrated" in the log of the website | A step of the migration failed | `docker compose run --rm frontend node scripts/migrate.mjs --check`, give the user of the database the rights named in `docs/troubleshooting.md` |
| The sign-in goes round in circles | Address or secret of the Discord application do not fit | Compare `DISCORD_CLIENT_ID`, `NEXT_PUBLIC_DISCORD_CLIENT_ID`, the secret and the address under OAuth2 |
| The bot is online, but says that music is not reachable | Lavalink does not answer | Team, Settings, Music, test the server. Is port 2333 open for the container of the bot? |
| The Control Panel shows an old queue | Bot and website do not find each other | Is `CONTROL_PANEL_API_KEY` the same for both? Is Redis there? |
| The website is slow after an update | The first call of each page is always slower | Wait a minute. If it stays, look at `docs/operations.md` |

*Deutsch*

| Was du siehst | Was es ist | Was du tust |
| --- | --- | --- |
| „Database not migrated“ im Log der Website | Ein Schritt der Migration ist fehlgeschlagen | `docker compose run --rm frontend node scripts/migrate.mjs --check`, dem Benutzer der Datenbank die Rechte aus `docs/troubleshooting.md` geben |
| Die Anmeldung dreht sich im Kreis | Adresse oder Geheimnis der Discord-Anwendung passen nicht | `DISCORD_CLIENT_ID`, `NEXT_PUBLIC_DISCORD_CLIENT_ID`, das Geheimnis und die Adresse unter OAuth2 vergleichen |
| Der Bot ist online, sagt aber, die Musik sei nicht erreichbar | Lavalink antwortet nicht | Team, Einstellungen, Musik, Server testen. Ist Port 2333 für den Container des Bots offen? |
| Das Control Panel zeigt eine alte Warteschlange | Bot und Website finden sich nicht | Ist `CONTROL_PANEL_API_KEY` bei beiden gleich? Ist Redis da? |
| Die Website ist nach einem Update langsam | Der erste Aufruf jeder Seite dauert immer länger | Eine Minute warten. Bleibt es so, hilft `docs/operations.md` |

---

## Decisions (Knowledge base)

**Title:** Why it is the way it is | Warum es so ist

- **YouTube is off.** Its terms do not allow bots to play its music. The operator can switch it on and then carries the risk.
- **Message text is optional.** Slash commands work without reading messages. Only chat commands and the music channel need the Message Content Intent.
- **Personal statistics are off.** Everybody switches them on for themselves, or not at all.
- **Settings are in the Control Panel, not in files.** Encrypted in the database, with a history. `.env` only holds what is needed to start.
- **One plan per server, not per person.** That way everybody on a server has the same.
- **English in the code, translations by people.** A language appears once 80 percent of it is checked.

*Deutsch*

- **YouTube ist aus.** Die Nutzungsbedingungen erlauben Bots nicht, seine Musik abzuspielen. Der Betreiber kann es einschalten und trägt dann das Risiko.
- **Nachrichten mitlesen muss nicht sein.** Slash-Befehle funktionieren ohne. Nur Chatbefehle und der Musikkanal brauchen den Message Content Intent.
- **Persönliche Statistik ist aus.** Jeder schaltet sie selbst ein oder gar nicht.
- **Einstellungen stehen im Control Panel, nicht in Dateien.** Verschlüsselt in der Datenbank, mit Verlauf. In der `.env` steht nur, was zum Start nötig ist.
- **Ein Plan gilt für einen Server, nicht für eine Person.** So haben auf einem Server alle dasselbe.
- **Englisch im Code, Übersetzungen von Menschen.** Eine Sprache erscheint, sobald 80 Prozent geprüft sind.

---

## A new version (Announcements, for each release)

**Title:** VectoBeat [number]: [the one thing people notice]

[Two sentences: what is new for people who only listen.]

**For admins:** [what to look at in the Control Panel]
**If you run it yourself:** [what to do before and after, link to `docs/operations.md`]

All changes: [link to the release]. Questions go below or into Q&A.

*Deutsch*

[Zwei Sätze: Was ist neu für Leute, die nur zuhören.]

**Für Admins:** [worauf du im Control Panel achten kannst]
**Wenn du es selbst betreibst:** [was davor und danach zu tun ist, Link zu `docs/operations.md`]

Alle Änderungen: [Link zur Version]. Fragen unten oder unter Q&A.
