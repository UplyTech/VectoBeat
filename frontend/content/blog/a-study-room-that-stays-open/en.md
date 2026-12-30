# A study room that stays open
A voice channel where nobody talks and quiet music never stops. Half an hour to set up, and then it mostly runs itself.

Alone at a desk you last forty minutes, perhaps. With three other people working next to you, it turns into two hours. Nobody has to say anything. It is enough to know that they are there. A study room on Discord gives you that, and it has no closing time.

![The skull in front of a huge clock](scene:clock)

One thing first, so you aren't disappointed later. The room described here uses two features of the [Starter](/pricing) plan: saved playlists, and a bot that stays when the channel is empty. Further down you will find out how far you get without a plan. It's further than you might think.

## Step 1: the channel

Create a voice channel in Discord and give it a name that attracts nobody who wants to chat. "Silent work" is clearer than "Study".

Now for the trick. In the settings of that channel, take the "Speak" permission away from `@everyone`. It will be properly quiet, even if somebody forgets their microphone. Then allow the bot to speak, explicitly, because Discord treats music as speech. Forget that part and you will all sit there, very focused, in total silence.

Join the channel and let the bot confirm that everything is right:

```command
/permissions
```

A text channel next door helps. People write down what they want to get done today. It sounds like school, and it works.

## Step 2: the music

Aim for forty to sixty tracks. With fewer, you know every note after a week. With more, nobody can be bothered to choose them. A mix that holds up well:

- Lo-fi, because it is even and wants nothing from you.
- Calm piano and ambient for texts you really need to understand.
- Soft electronic music for tasks you simply work through.
- No singing in a language you know. Your brain will listen in.

If you don't want to start from zero, ask for a foundation and throw out what bothers you:

```command
/mood focus
```

Skim through it once. Tracks that begin softly and then explode have no place here. When the queue is good, save it. You need the "Manage Server" permission for that.

```command
/playlist save focus
```

![Playlists in the Control Panel](shot:playlists)

## Step 3: quiet from the first second

Background music is right when you forget it is on. The starting volume applies every time the bot joins.

```command
/profile set-volume 30
```

The player in the Control Panel also has a sound called "Night", with less bass and softer treble. It was made for late hours but does nicely here too.

## Step 4: let it go round

```command
/loop Queue
```

After the last track the first one begins again. Then open "Sound and queue" in the Control Panel and switch on "Stay around the clock". From that moment the bot sits in the channel and plays, whether or not anyone is there. Whoever arrives first at half past six in the morning walks into a room where the light is already on. That is the whole point.

Another switch in the same place shows the current track right at the voice channel. For that, the bot needs the Discord permission to set the voice channel status.

## Step 5: breaks you can hear

A lot of people like to work in blocks, 25 minutes on and 5 minutes off, for example. You don't need an app for it. Build the break into the playlist.

| Part | What is in the list | Length |
| --- | --- | --- |
| Work | Eight to ten calm tracks | about 25 minutes |
| Break | Two songs with vocals that everybody likes | about 7 minutes |
| Work | Another eight to ten calm tracks | about 25 minutes |

When somebody starts to sing, you get up. When the singing stops, you sit down again. After a week you do it without thinking. Just make sure nobody shuffles the list, or your timetable becomes a lottery.

> **Skull:** I do nothing during my break. I also do nothing during working hours. It's surprisingly restful.

## Step 6: three rules on the door

Pin them in the text channel. Keep them short and leave out the threats.

1. No talking in here, there are other channels for that.
2. Music requests go into the text channel, not into the queue.
3. You may leave without saying goodbye.

To make rule two hold for people who don't read, open "Rights and DJs" and set adding songs to "DJs".

## And without a plan?

That works too, with two compromises.

**The playlist** lives with a music service, and whoever comes first in the morning pastes its link after `/play`. The queue has room for 100 tracks. `/loop Queue` keeps them going round as well.

**The bot** leaves an empty room after five minutes by default. You can raise that to sixty, which gets it through any lunch break, though not through the night. If somebody returns in time, it carries on where it stopped.

For a group that arranges to meet, this is all you need. A plan is worth it once people drop in at completely different hours.

![A quiet evening with a lamp and a book](scene:night)

## After two weeks

Look at the statistics and pay attention to the hours. Often the room turns out to be busy at times you never expected, on Sundays at eleven, say. Then you know when it makes sense to sit there yourself. Rooms fill up when somebody is already in them. Swap ten tracks while you are at it, or your regulars will hear nothing but the transitions.

For a sample day with times, see the page for [study groups](/use-cases/study). The short technical version is in the guide [Let the music run all day](/guide/around-the-clock).
