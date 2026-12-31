# Music in several voice channels

Discord lets a bot into one voice channel per server. For a second channel at the same time there has to be a second bot account. VectoBeat can bring such accounts along: "VectoBeat 2", "VectoBeat 3" and so on, up to nine.

- They run in the same process, on the same Lavalink and with the same settings.
- They have no commands and write no messages. Commands, buttons, messages and the Control Panel all belong to VectoBeat.
- `/play` in a voice channel picks a free one by itself if VectoBeat already plays in another channel. If none is free, or none is on the server, everything works as with one bot.
- Every other command (`/skip`, `/queue`, `/stop` …) goes to the bot in the voice channel of the person who types it.
- Each has its own queue, player message, volume and its own place to come back to after a restart.
- They come with Pro. On Free and Starter nobody is sent, and the player names the plan instead of the invitation. One that is already playing finishes its evening after a change of the plan.
- The schedule sends a free one if VectoBeat is busy at that time.

Without `EXTRA_BOT_TOKENS` none of this exists and nothing changes.

## What the owner has to set up

For each further bot, in the [Discord Developer Portal](https://discord.com/developers/applications):

1. **New Application**, name it "VectoBeat 2" (then 3, 4 …). Give it the same picture as VectoBeat, best with the number on it.
2. **Bot**: switch **Public Bot** on, otherwise only you can invite it. Leave all three **Privileged Gateway Intents** off, they are not needed.
3. **Bot > Reset Token** and copy the token. Discord shows it only once.
4. **Installation**: only **Guild Install**, install link **None**. People invite it from the Control Panel, that link has the right permissions.
5. Leave **Interactions Endpoint URL** empty. The bot has no commands.
6. Enter the tokens in the Control Panel under Team, Settings, Discord, separated by commas, in the order of the numbers, then restart it:

   ```bash
   EXTRA_BOT_TOKENS=token-of-vectobeat-2,token-of-vectobeat-3
   ```

The log says `Further bot 2 is ready as VectoBeat 2 on 0 server(s).` A wrong token is reported with its number, the others start anyway.

From about 75 servers on, Discord asks to verify a bot, and without that it cannot join more than 100. This holds for each account on its own, so begin with number 2 early enough. In the application, say that it only plays music and is steered by VectoBeat.

## On a server

Whoever manages the server opens the player in the Control Panel. As soon as there are further bots, a line for each of them stands above the record: the channel, the song, or **Invite**. A click on a line shows the player of that bot, and everything on the page then belongs to it.

The invitation asks for four permissions: View Channels, Connect, Speak and Use Voice Activity.

## Switching off

Empty `EXTRA_BOT_TOKENS` and restart. The accounts stay on the servers as offline members and can be removed there. To take away a single one, remove its token; the numbers of those behind it move up.

## How it works

`bot/src/services/extra_bots.py` starts the accounts and decides who plays where. `bot/src/services/seats.py` remembers for the running command or event which bot it is about; `bot.lavalink`, `bot.session`, `bot.troubles` and `bot.comeback` then belong to that bot. Keys in Redis that belong to one player get the number at the end, for example `player:now:<server>:2`.

- `POST /guild/<id>/<action>` takes `player` with the number of the bot. Without it, VectoBeat is meant.
- History, statistics, playlists, rules and rights belong to the server and hold for all of them.
- The live queue that is pushed to the website and the public API v1 show VectoBeat itself.
- Each bot needs a connection of its own to every Lavalink node. Public nodes may limit that.
