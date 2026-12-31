# One queue, two screens
Drag a song up in the browser and Discord already has it in the right place. How that works, and what happens when two people drag at once.

A queue you can see in two places sounds like a small matter. Then you remember that five people are poking at it together, two in Discord and three in a browser, and that it keeps getting shorter by itself because music is playing. A look behind the scenes.

## Only one is right

The first decision is the one that counts. There is exactly one real queue, and the bot has it. Everything else is a picture. The message in Discord is a picture, the [Control Panel](/control-panel) is one, and so is the party view on your television.

That may seem obvious. It isn't. You could keep a second list in the browser and compare the two. Then you need rules for who wins when they disagree, and one day the wrong one wins. With a single original there is nothing to argue about. At worst, a picture is slightly out of date.

Which leaves one question: how do you keep pictures fresh?

## Way one: asking

While you have the panel open, it asks the bot every three seconds what is playing, how far along it is and what comes next. When the tab is in the background it stops, and as soon as you return it asks straight away.

Three seconds is fine for music. For a progress bar it would be dreadful, because the bar would jerk along like an old lift. So the page keeps counting on its own between two answers. It knows that the song is playing and how long it is. The next answer nudges the bar into place, usually by so little that you can't tell.

## Way two: being called

From the Starter plan on, the panel doesn't have to wait for its next question. It keeps a line open, and the bot speaks up the moment something changes. The technology behind it is Socket.IO. The effect is that a song somebody adds in Discord shows up in the browser almost at once.

There is a detail we like. The message itself is never displayed. It is only a knock on the door. After it, the page asks the bot how things really stand, so a message that arrives late can never put something old on your screen.

![The player in the Control Panel](shot:player)

## Press, don't wait

When you click pause, the record should stop now, not once a confirmation has come back. So the page acts as if it had worked and sends the request at the same time. Nearly always, that is correct. If the bot refuses, because only DJs may skip on your server for example, the display jumps back and a sentence at the bottom tells you why.

There is a small trap in this. Suppose the page has just asked what is playing, and a tenth of a second later you press pause. An answer then arrives that still says "playing". If it were shown, the button would flip back and forth. That's why the page remembers whether anybody has pressed something since it asked. If so, it throws the answer away and asks again.

## When two people drag at once

Now for the tricky case. You want to remove song number four. While you are aiming, the current song ends, everything moves up, and number four is suddenly a different one.

The simple way would be to tell the bot "remove place four", and that would be the wrong song. So the browser always sends both, the place and the title it saw there. If they don't match, the bot does nothing and replies:

"The queue has moved on in the meantime. It is up to date again now."

Your second try hits the right one. We prefer one extra click to one lost favourite.

| What happens | What the page does |
| --- | --- |
| You press, the bot agrees | Stays the way it already looks |
| You press, the bot refuses | Jumps back and says why |
| Somebody else was faster | Shows the new state and leaves the decision to you |
| The bot doesn't answer | Shows the last known state and asks every ten seconds |

## Undo

If you empty the queue by accident, there is an "Undo" at the bottom for eight seconds. The bot remembers what it looked like before. It doesn't just put the old picture back, though, because things may have happened in the meantime. Songs that have played since then stay gone. Songs that somebody added during those seconds stay in.

> **Skull:** I would have liked an undo button. In my case it had been longer than eight seconds.

## When the bot disappears

During a restart the pictures have no original for a moment. The panel then shows the last state it knew and tells you how old it is. The skull sleeps in the meantime.

The bot has left itself a note. Every ten seconds it writes down what is playing, where it is and what is waiting. After the restart it reads the note and carries on. To you it looks like a short pause.

## Try it, ideally with a friend

Open the player in a browser with Discord next to it. One of you sends the command while the other watches the list move:

```command
/move 5 1
```

Then drag a song in the browser and look at the message in Discord with the next three. It is adjusted after each change, though every two seconds at most, because Discord slows you down if you change too much.

![The Control Panel on a phone](shot:phone)

Want one more picture? Switch on the page for members under "Rights and DJs". Everybody on the server can then see what is coming, and nobody needs access to the panel for it.

![The page for members](shot:member)

If you'd like to build a picture of your own, a display for your desk perhaps, our API gives you the same data. It comes with Pro and is described, with examples, [for developers](/developer).
