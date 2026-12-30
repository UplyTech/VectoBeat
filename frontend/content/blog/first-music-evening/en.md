# The first music evening on your server
A running order with times, from the invitation to the last song. All you need is a voice channel.

**The day before.** In Discord, tap the name of your server, then "Create event". Pick the voice channel and write something like "Music, everybody brings a song". People who click "Interested" get a reminder from Discord.

**7.50 pm.** You are early. Good, because now you can set a volume that people can talk over. Start at 50 and adjust later.

```command
/volume 50
```

If the bot answers that it is not in a voice channel, start some music first and try again.

**8 pm.** Three people have turned up and none of them wants to choose the first song. Take that job away from them:

```command
/mood
```

Leave the option empty and the bot goes by the time of day. The room is no longer silent, which is usually all it takes for the first request.

![The skull on the sofa, popcorn within reach](scene:sofa)

**8.20 pm.** Say it out loud once: "Type /play and then a song." Requests line up at the end of the queue.

**9 pm.** Somebody has added seven songs in a row? Drag a few of them further down in the [Control Panel](/control-panel), or use `/move` in Discord.

![The queue in the player](shot:player)

**9.30 pm.** A quick quiz. Eight questions are over in less than four minutes, and the music picks up where it stopped.

**10.30 pm.** Announce the last song before it starts. Whoever shouts "one more" gets to pick it. End the evening with `/stop`, and if at least five songs have played, the bot posts a short summary.

Everything here works on the free plan. Keeping the evening as a playlist comes with [Starter](/pricing).
