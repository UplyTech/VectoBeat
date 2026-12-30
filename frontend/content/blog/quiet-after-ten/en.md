# It gets quieter after ten
Three settings that let an evening settle down by itself. Your neighbours won't notice a thing, which is the idea.

At half past eight, loud is just right. At eleven the same volume is too much, only nobody notices, because everyone has slowly got used to it. One of you would have to turn it down, and nobody likes to be that person. So let the clock do it.

![The skull in front of a huge clock](scene:clock)

## 1. A good start

The starting volume applies whenever the bot joins the channel. Set it a little lower than feels right. People are happy to turn things up. They hardly ever turn them down.

```command
/profile set-volume 50
```

## 2. A rule with a time

Open "Automation" in the [Control Panel](/control-panel) and find the part called "When this happens". Put together this rule: when it is 22:00, then get quieter, to 30, until 6:00. It reads like a sentence and does what it says.

If somebody turns it up again by hand, because the song of the night has come on, they may. The rule won't argue. It goes by the clock in Germany unless another time zone has been set for your server, so allow for that if you live elsewhere.

![A rule under Automation](shot:automation)

## 3. A different sound

Turning it down only solves half of the neighbour problem. What comes through walls is mostly bass. So switch the sound in the player to "Night", with less at the bottom and softer treble. You still catch every word, and next door they catch nothing.

## What if only one of you is tired?

Then leave the settings alone. Right-click the bot in the voice channel and pull down the slider, which only affects that person. A shared volume is always a compromise. Your own isn't.

The music itself can calm down as well. At some point nobody requests anything any more, and a second rule can take over from there: when the queue is empty, then play the mood "Chill". If you don't want to wait that long, do it by hand:

```command
/mood chill
```

The evening doesn't stop with a bang this way, it fades out. You usually only notice when somebody says that they are really going to bed now.
