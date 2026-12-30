# A big crowd in one voice channel
With twenty people, music sorts itself out. From a hundred on you need a plan. Here is one, from the week before to clearing up.

It is rarely the music that ruins a big evening. The trouble starts when eighty people can all press the same button. So nearly all of the work is preparation. On the night itself you should have as little to do as possible, because people will be messaging you non-stop.

![The skull behind two turntables](scene:mixer)

## One week before: who is at the desk?

Find two or three people and hand out jobs, rather than letting everyone do everything.

| Role | Does | Needs |
| --- | --- | --- |
| Music | Goes through requests, builds the order | DJ role |
| Door | Mutes people, answers questions | Your usual moderator role |
| Backup | Knows everything, does nothing, steps in | DJ role |

There are two ways to equip the music team. The DJ role counts in Discord. You can also use a link to bring up to 25 people into your team in the [Control Panel](/control-panel). They see player, playlists and history, but no settings and no billing, and they get no extra rights on Discord for it.

```command
/dj add-role
```

## Three days before: who may do what?

This is the decision that matters most. "Rights and DJs" asks three questions, and you answer each one separately.

- **Adding songs:** "Everyone" works for up to fifty people. Beyond that go for a vote or DJs only, or the queue grows faster than it plays.
- **Skipping songs:** DJs. In a vote more than half of the listeners would have to press the button, and with two hundred that never happens.
- **Sorting the queue:** DJs, no debate.

Requests should still get through. That is what the page for members is for. Anybody on your server can look up what is playing and what comes next, ask for a song or vote on suggestions. Switch it on in the same view and pin the link.

![The page for members](shot:member)

## Two days before: limits

"Sound and queue" has a few numbers to set. Treat these as a starting point:

| Setting | With around 100 people | Why |
| --- | --- | --- |
| Longest song | 6 minutes | No single person takes over the night |
| Songs per person | 2 | More people get a turn |
| Take turns | On | In rounds, not by typing speed |
| Longest queue | 100 | At four minutes a song that is more than six hours |

A hundred songs fit into the free plan, and you will hardly need more in one evening. While you are there, put anything that has caused trouble before on the block list. Titles or artists, separated by commas.

## The day before: dress rehearsal

It sounds excessive and takes ten minutes. Go into the real channel with two others and run through it.

1. Does the bot come in, and can you hear it?
2. Can somebody without a DJ role skip? They shouldn't be able to.
3. Does a request through the page for members arrive?
4. Is the volume low enough for an announcement to be understood?

```command
/voiceinfo
```

This command shows connection, permissions and the number of waiting songs at a glance. Keep the output. If something is off during the evening, you can see what has changed.

Then prepare about an hour of music to open with. Nobody requests anything at the beginning, and in large groups that phase lasts longer.

## The evening

**Half an hour early,** music is already on. People look into a silent channel and leave again.

**At the start** comes an announcement, thirty seconds at most. What is happening tonight, where to request songs, who can help. Pause the music for it instead of talking over it.

```command
/pause
```

**After that** the music team keeps ten songs in reserve. If the number drops below that, somebody adds more. If it climbs past thirty, stop taking requests, and say so.

**When it gets crowded,** the bot can turn itself down as more people join. The switch is under "Automation". Leave it off for evenings where everybody is muted and only wants to listen.

![Who did what, in the Control Panel](shot:dj)

**If there is an argument,** look before you judge. The bot notes which DJ skipped, stopped or shuffled, and when.

```command
/dj show
```

## The emergency plan

Write it down beforehand and pin it in the team channel. At half past ten nobody feels like reading instructions.

- **It suddenly goes quiet.** Check the player first, in case somebody pressed pause. It is usually that.
- **The bot is gone.** After a restart it returns by itself and plays on from the same spot. Give it a minute and look at the [status page](/status) in the meantime.
- **It stutters for everyone.** In Discord, change the region under "Edit channel".
- **It stutters for one person.** That is their connection. Be nice about it.
- **Somebody adds rubbish.** Remove it, carry on, don't comment. Attention is exactly what they are after.

```command
/remove 1
```

Agree with your backup who acts when it counts. Three people helping at once tend to skip three songs.

## The day after

Look at the history and the statistics. Which hour was the busiest? Which song came up more than once? That gives you two sentences for a review in your announcement channel, and people enjoy reading those.

![Statistics of the server](shot:stats)

Then loosen the strict rules again. What made sense for two hundred people only annoys the seven who are there every Tuesday. There is a similar running order for streams on the page for [streamers and creators](/use-cases/creators). If you host evenings of this size regularly, have a look at the work the [bigger plans](/pricing) take off your hands.
