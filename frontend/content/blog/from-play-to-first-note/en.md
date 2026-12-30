# From /play to the first note
You press Enter, and shortly after there is music. A walk through everything that happens in between.

It feels like flicking a light switch. In fact your command travels a fair distance and passes through several programs, each of which knows only its own small part. Let's follow it on foot.

```command
/play your favourite song
```

![Commands and the answer of the bot](shot:commands)

## Stop 1: Discord

Your Enter reaches Discord first. Our bot has registered a list of its commands there, which is how Discord could make suggestions while you were typing. Now it wraps up a parcel with the server, the text channel, the person and the search text, and hands it to the bot.

A clock starts ticking. Discord allows three seconds for an answer, then it shows "The application did not respond". That is plenty of time for a computer, unless it has to ask a music service first. So the bot immediately says "hold on, I'm on it", and has bought itself some room.

## Stop 2: the bot

The bot is a Python program. It talks to Discord through a library called discord.py. Before it searches for anything, it has questions.

- Are you in a voice channel at all? If you aren't, it says so in one sentence that disappears after ten seconds.
- May you add songs on this server, or is that up to the DJs?
- Can the bot itself enter your channel and speak there?

If the answers are fine, it walks in. You see it appear in the channel while the search is still going on.

## Stop 3: the search

With a link the bot already knows where to go. With a title it asks around in order: YouTube first, SoundCloud if that turns up nothing, then Apple Music. It remembers the result for a while, so if somebody searches for the same thing a minute later, nobody needs asking again.

The one doing the actual searching is called Lavalink. It is a separate program that does nothing but music, and does it well. Bot and Lavalink stay connected all the time and pass short messages back and forth.

## Stop 4: house rules

There is a song on the table now. Before it gets into the queue, the bot looks up what your server wants.

1. Is the title or the artist on the block list?
2. Does your plan include this source?
3. Is it too long? On the free plan, ten minutes is the limit.
4. Do you already have as many songs waiting as one person may have?
5. Is there any room left?

If a song fails one of these, you are told which. We care about that. "Doesn't work", with no reason given, is the rudest thing a program can say.

![The queue in the player](shot:player)

## Stop 5: the sound

If nothing was playing, the bot now tells Lavalink to start. Here comes the part most people picture differently. The bot never touches the audio. Not a single note passes through it.

Lavalink fetches the song from its source, applies the volume and the sound you have set, and packs it as Opus, the format Discord uses for speech and music alike. It then sends small parcels of twenty milliseconds each straight to Discord's voice server, fifty of them every second. That server passes them on to everybody in the channel.

So the bot is a director rather than a musician. When you press pause, it gives Lavalink a sign. That is also why it can ask quiz questions and count votes at the same time without the music tripping up.

## Stop 6: telling everyone else

The song is on. Everybody who is watching should know.

In Discord you get the message with cover, progress and buttons. It stays one and the same message, refreshed about every 15 seconds, so your channel does not fill up. If you have the Control Panel open, the record starts to spin. And Redis, a database that keeps everything in memory and is very quick because of it, receives a note: this song, this position, this queue. A fresh note follows every ten seconds.

Think of that note as insurance. If the bot restarts, for instance because we have put a new version in place, it reads the note, returns to the channel and carries on from the same spot.

![Songs that played recently, in the history](shot:history)

## What if something snaps on the way?

Now and then a song vanishes from the web while it waits in your queue, or a source gives up in the middle of a chorus. The bot then looks for the same recording elsewhere. It compares title, artist and length, so that it doesn't end up with a live version or a remix. If it finds a match, the music continues from where it stopped. After three failed attempts the next song plays, and a short line in the chat says what happened.

## Who does what, in short

| Program | Job |
| --- | --- |
| Discord | Takes your command and spreads the sound in the channel |
| The bot | Checks rights and rules, keeps the queue, writes messages |
| Lavalink | Finds songs and delivers the sound |
| Redis | Remembers what is playing right now |
| MySQL | Looks after settings and plans |
| Next.js | Shows you all of it in the browser |

## See for yourself

Two commands let you peek into the engine room. This one measures how quickly the bot answers:

```command
/ping
```

And this one shows how the music server is doing:

```command
/lavalink
```

If nothing happens at all one day, you don't need to guess where it is stuck. The [status page](/status) asks the bot every 30 seconds whether it is still there. When everything is green, the trouble is nearly always at stop 2, in the shape of a missing permission. The [troubleshooting guide](/guide/no-sound) covers that.

You can also read the whole route in the source code, which is public on GitHub. For a list of the programs with a line about each, see [Technology we use](/technik).
