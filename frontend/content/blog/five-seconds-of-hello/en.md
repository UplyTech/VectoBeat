# Five seconds of hello
You join the voice channel and your song rings out for a moment. How greetings work, and how not to overdo them.

Boxers have walk-on music. You have been joining the same channel for years and nothing happens. That can be changed, provided that two sides agree.

![The skull with a party hat](scene:gift)

**The server says yes.** Somebody who manages it opens "Automation" in the [Control Panel](/control-panel) and adds a rule under "When this happens". It reads like a sentence: when somebody joins the channel, then their greeting plays.

**You say yes.** You choose the song yourself, in Discord. You also give the second it should start at and how long it lasts. Five seconds is the maximum, and rightly so.

```command
/greeting set
```

If you haven't chosen a song, nothing happens when you join. Nobody gets announced without being asked.

![Rules under Automation](shot:automation)

## What it does

If music is on, the bot makes room, plays your five seconds and returns to the same spot. When bad wifi throws you out three times in a row, you won't be celebrated three times. Only after half an hour does it count as an entrance again. The history leaves greetings out, or yours would soon be the most played song on the server.

## Finding five good seconds

- Go for the moment where the song takes off rather than its beginning. Most intros last longer than five seconds.
- A melody ages better than a scream. The scream is funny once. By the twentieth time it isn't.
- Listen to it on your own first. Loud in your head and loud in the channel are two different things.

With more than ten people we would switch the rule off. Otherwise an evening begins with a string of fanfares while somebody tries to finish a sentence.

Tired of your own entrance? `/greeting remove` deletes it everywhere, at once.
