# Bot Runtime Overview

The Discord bot is built on `discord.py` with Lavalink for audio transport. It shares the root `.env` with the control panel and is containerised via `bot/Dockerfile` (root build context).

## Stack
- Python 3.14, `discord.py` AutoShardedBot
- Lavalink v4 for playback (WebSocket + REST)
- Redis (all keys below `vectobeat:`, `docs/operations.md`) for queue snapshots/history and autoplay hints; MySQL for concierge/success pod/automation bridges via the control panel
- Prometheus metrics on `:3052`, Status API on `:3051`
- Queue sync publisher + telemetry webhook emitter, analytics export buffer, automation audit, concierge/success pod/scale contact services

## Running locally
```bash
cd bot
python3 -m venv .venv
source .venv/bin/activate
pip install --require-hashes -r requirements-dev.txt   # versions: requirements*.in, then scripts/lock_bot.sh
set -a && source ../.env && set +a
python -m src.main
```
Requires Lavalink, Redis, and MySQL (use `docker compose up` from the repo root to start dependencies).

## Languages
Every text a user sees is written in English in the code, as `t("Nothing is playing right now.", lang)`. The English text is the key, `bot/src/locales/<language>.json` maps it to the translation. English is used wherever a translation is missing.

- Which language: the one chosen with `/settings language`, otherwise the user's Discord language for private answers and the server's for public messages, otherwise English.
- Names, descriptions and options of the commands are translated too, see [docs/translations.md](./translations.md). In a text, write a command as `` `/play` ``, also in the translation: `t()` puts in the name of the language and makes it something to tap.
- New language: volunteers translate it on the website, see [docs/translations.md](./translations.md). By hand: `python -m src.utils.translation_checks template fr` (run in `bot/`) writes `src/locales/fr.json` with every text and empty values. The bot offers a language once 80 percent of it are filled in, or when the website says that it is online.
- After changing texts: run `template de` again to add the new keys (translations are kept), then `python -m src.utils.translation_checks check`. It lists missing, unused and too long texts and wrong `{placeholders}` per language.
- Texts kept in a constant are wrapped in `mark("…")` and passed to `t` later. For numbers use `tn("{count} song", "{count} songs", number, lang)`.

### Tone
The setting `botTone` picks one of three versions for the 26 most frequent sentences: `casual`, `matter-of-fact` or `skull` (dry humour). They stand side by side in `bot/src/utils/tone.py`, one line per tone; everything else has one version. `python -m src.utils.tone de` prints them with their translations. In the code, `say(bot, guild_id, "Paused", lang)` takes the casual version and finds the others.

### Messages
Every message is Components V2, there are no classic embeds and no plain text any more. `src/utils/cards.py` builds them:

- `view=card(embed, view)`: an `EmbedFactory` result as a container with a coloured edge, the buttons of `view` below. Title, fields, picture and footer become text and pictures. At most 4000 characters, longer text is cut.
- `view=plain("One sentence.")`: only text.
- `view=view.closed()`: the same message without buttons. An edit always sends the whole message again. `view=None` would leave nothing.
- `kept(message, view)`: keeps the content of a message from before this change, for example votes on ideas.
- Every own view derives from `CardView`. Discord does not allow `content`, `embed` or `embeds` next to such a view. `tests/test_cards.py` reads the code and fails if one of them is used.

Colours come from `theme` in `config.yml`: the orange of the brand, green, yellow, red. A server gets its own colour only if it has chosen one. Emojis only stand for a state.

### Errors
Small mistakes with the music ("Join a voice channel first") are one short sentence for everybody and go away after 10 seconds: `short_answer(inter, "…")` in `bot/src/utils/replies.py`. Settings, plans, favourites and missing rights in a list stay private (`send_private`).

## Settings for the bot in Discord
All of them have a default in `bot/src/services/bot_options.py` and work without the Control Panel.

| Key | Values | Default | Effect |
| --- | --- | --- | --- |
| `playerMessage` | `one`, `per_song`, `on_request` | `one` | How many player messages there are |
| `botTone` | `casual`, `matter-of-fact`, `skull` | `casual` | See above |
| `stayConnected` | switch, from Starter | off | The bot stays around the clock |
| `leaveAfterMinutes` | 1–60 | 5 | How long it waits without listeners or music |
| `channelStatus` | switch | off | The song as status of the voice channel |
| `voteSkipPercent` | 10–100 | 50 | More than this share of the listeners has to vote |
| `eveningSummary` | `summary`, `goodbye`, `silent` | `summary` | What comes after at least five songs |
| `achievementNotice` | `private`, `channel`, `silent` | `private` | Where new achievements are told: private message, music channel, nowhere |
| `chatNotes` | `important`, `all`, `none` | `important` | What the bot writes without being asked, next to the player: only when something goes wrong, everything, nothing |
| `takeTurns` | switch | off | One song per person in turn |
| `blockExplicit` | switch | off | Leaves out songs marked as explicit |
| `blockedSongs` | text, separated by commas or lines | empty | Titles and artists that are not played |
| `streamerMode` | switch | off | Only free music |

## Player message
`bot/src/services/session_service.py` is told what happens to the music (`player_events.py`, commands, Control Panel) and passes it on: player message, status of the voice channel, end of the evening, leaving.

- The message uses Components V2 (`bot/src/views/player_view.py`): cover, progress, next three songs, who asked for it, accent colour of the server. If Discord refuses it, the same is sent in a simpler layout.
- It is changed about every 15 seconds and after commands, at most every two seconds, and only if something on it is different. With `one` it moves to the bottom when a new song starts and somebody has written below it.
- The buttons have fixed IDs and one registered view, so they work after a restart. Each runs the command of the same name and follows its rules.
- `/nowplaying` puts the player at the bottom of the channel. Servers with the announcement style "minimal" (`/profile set-announcement`) keep their one line per song.

## Music channel
`/musicchannel create` (needs `Manage Channels`) or `/musicchannel set`. A message there is the name of a song, a link or a sound file. The bot plays it, deletes the message and its own answers, and keeps the player at the bottom. Without `Manage Messages` it leaves the messages and says so once. It needs the Message Content Intent; messages of other channels are dropped before their text is looked at.

## When something breaks
`bot/src/services/trouble_service.py`: if a song breaks off or does not start, the bot looks for the same recording (title, artist, length) in other sources and goes on at the same place. After three attempts the next song plays. If five songs in a row fail, the rest of the queue is kept and `/resume` goes on with it. One short message says what happened and goes away after 30 seconds (`chatNotes`).

`bot/src/services/comeback_service.py`: song, place, queue and volume go to Redis every ten seconds and once more when the bot shuts down (`SIGTERM`). After a restart it joins again and goes on, as long as somebody is still in the voice channel or `stayConnected` is on. Older than 15 minutes counts as over. If a Lavalink node fails, players move to another one; with a single node they go on once it is back.

## What the bot does by itself
All of this is off until a server switches it on (Control Panel, Automation).

- `askToPlay`: once an evening the bot asks in the music channel whether it should play, as soon as three people are in a voice channel. The first button is the mood that suits the time.
- `quietByPeople`: from 4 people on it gets quieter, down to half. Only heads are counted.
- `chatNotes`: `important` (default) says only that something went wrong, `all` also the rest, `none` nothing. Answers to commands always come.

### Rules
`bot/src/services/rules_service.py`, up to 20 per server, written as a sentence: when somebody joins the channel / the queue is empty / it is 22:00 / somebody starts a game, then play their greeting / a playlist / a mood / get quieter.

- Music from a rule never replaces music that is already playing. After a rule has brought music, it rests for 30 minutes.
- A rule for the empty queue goes before autoplay.
- Rules with a time only work while the bot is in a voice channel. What brings the bot along is the schedule.
- "Quieter" with a time holds until the second time. Night, rules and the number of people add up, and whoever turns the volume by hand is right until the next change.

**Greeting.** Two sides have to want it: the server with the rule, and the person with `/greeting set`. At most 5 seconds, then the song goes on at the same place. Whoever drops out and comes back within 30 minutes is not greeted again. A greeting is in no history and no statistics.

**Games.** Three have to agree: the owner of the bot, the server and the person.
1. Discord Developer Portal, your application, **Bot > Privileged Gateway Intents > Presence Intent**. From 75 servers on Discord has to approve it, with the reason: music that suits the game, only for people who have switched it on.
2. `BOT_PRESENCES=1`. The bot asks Discord at startup whether it has the intent and starts without it if not.
3. The server makes a rule, the person types `/privacy games allow:True`.

Everybody else's presence is dropped at once. What somebody plays is only in memory while they play it.

## Leaving and the end of an evening
Without listeners the bot pauses at once, leaves after `leaveAfterMinutes` and goes on if somebody returns before. The same time counts when people are there but nothing plays. With `stayConnected` it stays and plays on.

After `/stop` or before leaving, a summary follows if at least five songs ran: number, playing time, the most requested song and "Save as playlist". The button needs `Manage Server` and a plan with playlists, like `/playlist save`.

## More ways to music
- `/mood`: a mix from the same search words as on the website.
- `/radio`: stations from the community list [Radio Browser](https://www.radio-browser.info). Only the typed text is sent there. The outgoing connection to `*.radio-browser.info` must be allowed, and Lavalink needs the `http` source. A station has no end, so it is added behind the queue.
- `/playfile` and attachments in the music channel: MP3, FLAC, OGG, WAV, M4A and others up to 100 MB, played from Discord's server. Lavalink needs the `http` source. Nothing is stored.
- `/karaoke`: the lyrics move along with the song, from LRCLIB. A second `/karaoke` ends it.
- `/quiz start`: four titles to choose from, 20 seconds per song. The music from before comes back afterwards. Meanwhile no message, status, history or page of the website names the song. Points are only kept in memory.
- `/favorites` and the heart: up to 500 songs per person on every server.

### What does not play
`bot/src/services/song_filter.py` holds for commands, the website, autoplay, playlists and the quiz.

- `blockExplicit` only recognises titles that say "explicit" or "uncensored". Lavalink passes on no age rating, so the filter is not complete.
- `streamerMode` lets two sources through, checked on 2026-12-26: [NoCopyrightSounds](https://ncs.io/usage-policy) (own streams of independent creators, credit in the description) and Kevin MacLeod on [incompetech.com](https://incompetech.com/music/royalty-free/twitchFAQ.html) (CC BY 4.0, credit). For YouTube the bot asks YouTube's oEmbed for the address of the channel, because names can be copied. The player message shows the credit. This is no legal advice and no promise that a platform never mutes a stream.

## Stored data
| Where | What | Until |
| --- | --- | --- |
| Redis `favorites:<user id>` | Favourite songs with the time they were added | `/favorites remove`, `/favorites clear`, `/privacy stats delete` or deleting the account on the website |
| Redis `panel:rules:<server id>`, second copy in `bot_records` | The rules of the server, no people in them | They are deleted in the Control Panel |
| Redis `panel:greeting:<user id>` | Song, start and length of the own greeting | `/greeting remove`, `/privacy stats delete`, the account page or deleting the account |
| Redis `panel:games-consent` | IDs of people who let the bot react to games | `/privacy games allow:False`, `/privacy stats delete`, the account page or deleting the account |
| Redis `player:now:<server id>`, `player:queue:<server id>` | What is playing, to go on after a restart | 15 minutes, or the end of the music |
| Redis `player:message:<server id>` | Channel and message ID of the player | The message is removed |
| `data/guild_profiles.json` | `music_channel_id`, `music_channel_told` | `/musicchannel off` |

Evening, quiz and karaoke only live in memory. The greeting for whoever added the bot is sent once and not noted; who it was comes from the audit log if the bot may read it, otherwise it is the owner.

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
`/voteskip` is free for every server. The song is skipped once more than half of the listeners in the bot's voice channel have voted, bots excluded (`voteSkipPercent` changes the share); others join in with the button "Skip too".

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
- Config file `bot/config.yml` is mounted by Compose; most settings, also the token and the Lavalink servers, come from the Control Panel. `src/configs/managed.py` fetches them from the website before the bot starts (`docs/settings.md`).
- Metrics are exposed at `http://<host>:3052/metrics`; status at `http://<host>:3051/status`.

## Bot ↔ Control Panel bridges
- `/api/bot/server-settings` powers `/settings` commands, branding, queue caps, routing, and plan-aware AI recommendations.
- `/api/bot/queue-sync` receives queue snapshots (snapshot vs. realtime depending on tier).
- `/api/bot/events` and `/api/bot/automation-actions` capture audit/automation outcomes.
- `/api/bot/concierge`, `/api/bot/success-pod`, `/api/bot/scale-contact` handle concierge and success-pod lifecycles.

See `docs/architecture.md` for the full topology and `docs/deployment.md` for compose guidance.

## The command list maintains itself

`/help`, the page `/commands` and the view "Commands" in the Control Panel show what the running bot has loaded.
There is no list to keep up to date. A command that is added, renamed, changed or unloaded is right in `/help` at once,
on the website after 30 seconds at the latest. While the bot is away, the website shows the last list (`bot_commands`).

What the code cannot say stands next to the command (`bot/src/utils/command_info.py`):

```python
class QuizCommands(commands.Cog):
    help_area = mark("Quiz and karaoke")  # heading, otherwise the name of the file
    help_place = 50                       # smaller comes first

    @app_commands.command(name="karaoke", description="…",
                          extras=about(topic=FUN, place=3, words="lyrics songtext", example="…"))
```

All of it is optional. Parameters, choices, number ranges and needed rights are read from the command itself.
Commands with `staff=True` or in a cog with `help_staff = True` are never shown to users.
