# Every Friday at eight
The bot arrives, the playlist starts, and nobody had to remember. How the schedule works, and where it has the good manners to hold back.

Regular evenings seldom die for lack of interest. They die of the question who is going to start. It is eight o'clock, four people are in the channel, and all of them are waiting for the fifth, who usually does the music and is currently stuck in traffic.

On [Pro](/pricing), a setting can do that job. This article is about the schedule in the Control Panel, and all of it belongs to that plan. How far you get without it is further down.

![The schedule in the Control Panel](shot:schedule)

## Your first entry

The schedule plays saved playlists and nothing else, so you need one of those before you begin. Pick one that people like already. The last good evening, for instance:

```command
/playlist save friday
```

Now go to "Schedule" in the [Control Panel](/control-panel) and press "New entry". It asks you five things.

1. **Which playlist?** Friday.
2. **Which voice channel?** The one you meet in.
3. **On which days?** Friday only, or several.
4. **At what time?** Eight.
5. **Should people be reminded?** We will get to that.

Save it, and you are done. The entry counts every week until you switch it off or delete it. When everybody is away on holiday, pause it. That beats deleting, because you won't have to build it again.

## What happens at eight

The bot walks into the channel and puts the playlist on. If nobody is there it comes anyway, then pauses and waits. Should the room stay empty for the next few minutes, it leaves again without sulking.

If it is already playing in another channel at that moment, it won't pull the music away from the people there. Manners come before punctuality. So don't plan two things for the same time, as the bot can only ever be in one place.

What if it happens to restart at eight sharp? For two minutes it will catch up on the start. After that the appointment counts as missed, so that your opening music doesn't burst in at half past nine.

## The reminder

If you like, the bot writes to a text channel beforehand, between five minutes and two hours ahead. It looks roughly like this:

"**Friday** starts in 15 minutes in Living room, at 20:00."

Discord converts the time in that message for each reader. Somebody in New York sees their own afternoon hour. You never have to explain again what "eight, our time" means.

Fifteen minutes works well. Two hours ahead, everybody forgets again. Five minutes ahead, somebody is still in the bath.

People can also have their phones tell them. "An evening begins" is one of the messages you can switch on in your [account](/account). Everyone decides that for themselves, and it costs them nothing.

![The Control Panel on a phone](shot:phone)

## A week that looks after itself

One entry is handy. A few of them make a rhythm, and there is room for 25. On a server where people both study and party, a week might look like this:

| When | Playlist | Where | What for |
| --- | --- | --- | --- |
| Monday to Thursday, 4 pm | Focus | Study room | Homework, quiet |
| Wednesday, 7.30 pm | New | Living room | Hearing what was added that week |
| Friday, 8 pm | Friday | Living room | The main event |
| Sunday, 10.30 am | Breakfast | Kitchen | Waking up slowly |

Don't build all of it at once. Start with Friday, and only add something when people ask for it. A room where music starts for nobody four times a week feels emptier than a silent one.

## Quieter at night

The same page has a second helper. Under "Quieter at night" you choose from when until when, and how loud. The bot turns the music down and brings it back up in the morning. If somebody changes the volume by hand in between, that stays. A person who wants it loud at three in the morning has made up their mind, after all.

For all of this to happen at the right hour, set the time zone of your server at the top. It covers every entry. Daylight saving is taken care of as well. Eight o'clock remains eight o'clock.

> **Skull:** I have never been late. I have never been invited either, which helps.

## If you use events

Perhaps you already announce your evenings in Discord as events, with a picture and a button for people who are interested. No need to enter them twice. Switch on "Come along to server events", and the bot joins when an event in a voice channel begins, even if somebody starts it a few minutes early. You decide whether it brings a playlist or waits in silence for the first request.

This is the easier way for one-off evenings. The schedule is for anything that repeats.

## What can go wrong

**The playlist has been deleted.** The entry then says that it no longer exists and offers a button to fix it. If you only rename the playlist, the schedule picks up the new name by itself.

**The channel is gone.** The entry points that out too. Choose another one and carry on.

**The bot comes, but there is no sound.** New channels often have permissions of their own. Go in and ask:

```command
/permissions
```

**It is over after an hour.** The playlist had ended. At four minutes a song, three hours take about 45 songs. Alternatively, switch on suggestions, and the bot will go on looking for music after the last one. Those are part of Pro as well.

![Playlists in the Control Panel](shot:playlists)

## And without Pro?

In that case Discord does the reminding and a human does the starting. Create an event that repeats every week, then name two people who take turns to begin. One line is enough:

```command
/mood party
```

Rules with a time are available in every plan. They only work while the bot is sitting in a channel, though, and they never start music over music. That makes them good for turning things down late in the evening and not much use for opening it.

## The thing that matters most

After three weeks, look at the history. Which songs got skipped every single Friday? Take them out. Which ones did somebody add on the night? They belong in. A playlist that changes a little stays an evening. One that never changes turns into supermarket music.

The details are summed up on the [page about the schedule](/features/schedule).
