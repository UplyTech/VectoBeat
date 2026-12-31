# Settings in the Control Panel

Everything VectoBeat does not need to start is changed in the team area under Settings, `/control-panel/admin/settings`, and stored encrypted in the database.

Code: `frontend/lib/settings`, `frontend/components/team/tools/settings*.tsx`, `frontend/app/api/team/settings`, `bot/src/configs/managed.py`, `bot/src/services/managed_settings_service.py`. Migration: `frontend/prisma/history/20261231120000_settings`.

## What counts

Only the Control Panel. At the first start with these tables the website copies the values from the `.env` once. After that a value in the `.env` is ignored. The log of website and bot names such values, never what is in them. An emptied setting has its standard, not the old value from the `.env`.

A setting that joins the catalog in a later version is taken over at the first start that knows it. `setting_state.taken_over` holds the names that are done.

The website has to see the old values at that first start. With one shared `.env`, as in `docker-compose.yml`, that is the case.

Once everything runs, the third section of the `.env` can be deleted. Keep it for one release, so that a rollback to the version before finds its values.

## Who gets in

Owner and operations (`settings` in `lib/team/roles.ts`), signed in on the website, from our own pages, with a code from their authenticator app. The code opens the page for ten minutes, only for this session, and is checked with the limits and locks of the sign-in (`lib/two-factor-check.ts`). Without two-factor sign-in there is no access, only a hint how to set it up. A key of an account does not open the page.

## Changing something

1. "Prepare" checks a value and puts it into the draft. The draft is shared by the team and does not count yet.
2. "Test this area" tries the values with the draft on top: a mail to your own address, a message to the alarm channel, Stripe (only reads), Lavalink, Discord, Twitch, Last.fm, Sentry, GitHub and UplyTech. The answer is one word per service.
3. "Look and apply" shows old and new. Of secrets it only says "replaced". Applying is refused if somebody has changed the draft meanwhile.

After that all processes of the website read the new values, through Redis at once and otherwise within a minute. The bot is told too and also looks every five minutes. YouTube, the sale of plans and the alarms count there at once. What the bot reads only at its start is listed with "needs a restart". "Restart the bot" under "Start and stop" ends the bot the way `docker stop` does, and Docker starts it again. The music goes on where it was.

Secrets cannot be seen again after saving, only replaced or deleted. The page shows at most the last four characters, two from 12 to 19 characters and nothing below that. If the address that belongs to a password changes, the password has to be entered again. Otherwise somebody could have it sent to an address of their own.

Web addresses must not lead into our own network. For mail server, Lavalink, scaling and the UplyTech API the own network is fine, but not this machine itself and not the address where clouds hand out keys.

## Log, messages, history

- Every step is written into `team_audit` first, with the names of the settings and without values. Without the entry nothing is changed.
- Each applied change is reported to the alarm channel and the alarm address (`docs/team.md`). If those are changed, the old ones hear about it too.
- The history holds the last 50 changes, for 90 days at most, encrypted. "Take back" puts the old values into the draft.

## Backup

Only the owner can download one, because every password is in it. The file is encrypted with a password of your own (scrypt with N = 65536, r = 8, p = 1, then AES-256-GCM). It opens on every installation, also with another `DATA_ENCRYPTION_KEY`. Without the password nobody can open it. Loading a backup fills the draft, so you see what changes before it counts.

## Encryption, and a new main key

Each value is encrypted with AES-256-GCM. The key is made from `DATA_ENCRYPTION_KEY` with HKDF and a context of its own (`vectobeat/settings/v1`). The name of the setting is part of the check, so a value cannot be moved to another setting.

To change `DATA_ENCRYPTION_KEY`:

1. Download a backup.
2. If `TWO_FACTOR_ENCRYPTION_KEY` is empty, give it a new key of its own and restart the website once. At the start it seals the secrets of the two-factor sign-in with it, also those of people who have not signed in for a long time, and the log says how many. Without this step nobody gets through the two-factor sign-in any more. If the log names secrets that cannot be opened, stop here.
3. Set the new `DATA_ENCRYPTION_KEY` and restart the website, but not the bot. Settings are now marked as not readable and their standard counts, so no mail goes out in the meantime.
4. Load the backup under Settings, Backup, and apply it.
5. Restart the bot.

Both keys should have at least 32 characters (`openssl rand -hex 32`). The website says at its start if one is shorter, and `scripts/validate_env.py` refuses it.

Other data under this key, for example connected Last.fm accounts, cannot be read afterwards. People have to connect them again.

## The bot

`GET /api/bot/settings` gives the bot the settings it reads and nothing else. It is opened only by `CONTROL_PANEL_API_KEY` from the `.env`. Keys made on the page "Keys" do not work there, because whoever can make one could otherwise read passwords. The key needs at least 16 characters and must not be the one from `bot/config.yml`.

The bot asks before it starts. While the website is starting it tries again for 90 seconds. After that:

- With an answer from before it starts with that. It lies encrypted in `data/settings.sealed`, with a key made from `CONTROL_PANEL_API_KEY`.
- Without one it ends with a message that says why, and Docker starts it again.

If the key is wrong it ends at once. Answers are never written into the log.

If the website does not manage settings yet, for example because `DATA_ENCRYPTION_KEY` is missing, the `.env` counts for both.

## YouTube

`YOUTUBE_ENABLED` is off as a standard. While it is off:

- searches go to SoundCloud, and links to YouTube get a friendly answer,
- songs from YouTube in queues, playlists and favorites stay there. When it is their turn, the bot looks for the same song at another service. If there is none, it says so and plays the next one,
- songs from Spotify, Apple Music, Tidal and Amazon Music are looked up the same way, because Lavalink fetches their music from YouTube,
- switching it off during a song moves that song to another service.

Switching it on asks once more and names the risk.

## What stays in the `.env`

The page shows these only as "set" or "missing", with the reason: access to database and Redis, main keys, keys and addresses between bot and website, ports, commands of the shell, everything that could let somebody in or lock everybody out, the application at Discord that the sign-in needs, values that are fixed when the website is built, and what only separate scripts read. If `SKIP_API_AUTH` or a similar switch is on, the page warns.

The list with reasons is `FIXED` in `frontend/lib/settings/catalog.ts`.

## A new setting

Add it to `SETTINGS` in `lib/settings/catalog.ts` with name and explanation in English and German, and read it with `setting("NAME")`. Functions that take a whole environment get `settingsEnv()`. In tests and scripts, where nothing was started, both read `process.env`. `tests/settings.test.ts` fails if the code reads a variable that is not in the catalog.
