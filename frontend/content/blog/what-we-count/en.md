# What we count and what we don't
The statistics know which song you play the most. Whether they know your name is up to you.

At heart, statistics are tally marks. A song plays, you make a mark. It is fun to find out that Tuesdays are your wildest nights. It stops being fun once there is a name beside each mark and nobody was asked.

So we keep two separate lists. One has no names and is always running. The other has names, and it stays empty until you open it yourself.

![Statistics in the Control Panel](shot:stats)

## The list without names

For every song, the bot notes the title, the artist, how long it played and at which hour. It turns this into sums per day and per month for the server. That is where the [statistics](/control-panel) get your most played song from, and the evening of the week when most is going on.

Who added a song is not part of those sums. The page says "Everyone else" there. So you can look the owner of your server in the eye when it turns out that one Christmas song was played forty-two times. In August.

One oddity: our days end at six in the morning. Whatever plays at two at night belongs to the evening before. A calendar would object. Your memory won't.

## The list with names

It is off. For everybody, on every server, from the start. If you are curious how many songs you have contributed, switch it on for yourself:

```command
/privacy stats
```

The command asks what should happen, and there are four answers.

| You pick | What happens |
| --- | --- |
| on | From now on your songs count under your name. Nothing is added from the past. |
| off | Counting stops, and the numbers so far are deleted on the spot. |
| show | You see your choice, its date, and how many songs there are per server. |
| delete | Like off. You also vanish from every song history, and your favourites are gone. |

Your choice holds for all servers at once. The same switch is on the website, on the statistics page and in your [account](/account).

Why would anyone turn it on? For [achievements](/achievements), for one. The ones for music can only exist if somebody is allowed to count your songs. The ranking on your server works the same way. They are nice to have, and neither is a reason to nag people.

## Where your name does appear

Time for the honest bit. There is one place where you show up without having agreed to it, and that is the history.

It holds the last 500 songs of a server, each with the person who added it. You need that in daily life, because "who picked this?" is one of the great questions of any voice channel. The player shows it too. After 500 newer songs your entry drops off the end. If you would rather not wait, "delete" takes you out on every server immediately.

![The history with the latest songs](shot:history)

The history is visible to people who have access to the Control Panel of your server.

## How long things stay

| What | About a person? | How long |
| --- | --- | --- |
| History | Yes | The last 500 songs |
| Sums per day | No | 65 days |
| Sums per month | No | While the bot is on the server |
| Your songs per day | Only if you agree | 65 days |
| Your songs per month | Only if you agree | 400 days |

Once a month is over, we keep its 200 most played titles and artists and forget the rest. You may be grateful for that.

When the bot leaves a server, history and statistics are deleted after 30 days. If it returns before then, everything is still there. Your numbers therefore survive the afternoon on which somebody throws out the wrong bot.

> **Skull:** I took stock once. 206 bones. These days I count to one.

## Things we would rather not know

**Your conversations.** The bot listens to nobody in the voice channel. If you switch on "Quieter with more people", it counts heads and leaves it at that.

**Your messages.** Commands like `!play` only work if the bot gets to see messages. Any that don't look like a command are dropped at once, and none are stored. If that still bothers you, switch off commands as a chat message in the Control Panel and stick to the slash.

**Quiz points.** They live until the quiz ends. After that, the bot has no idea who lost.

**Greeting songs.** You won't find them in any history or statistic.

## What about the website?

We count page views only if you allowed it in the notice at the beginning. In place of your internet address we store a value that can't simply be traced back to you. If you say no, you miss nothing. Our numbers are a bit less precise, and we can live with it.

For the long version with every detail, see the [privacy policy](/privacy). Your account also has a section called "Privacy" where you can download everything connected to you, or delete it.

## Pictures without faces

After each month your browser turns the sums into a handful of pictures to show around: the first song of the month, your favourites, the loudest hour. They contain titles and numbers and never the name of a person, not even if all of you have agreed to be counted. Pictures get passed on, and your consent wasn't meant for other people's chats.

![A recap in pictures](shot:share)

## Three minutes well spent

Type `/privacy stats` once and choose "show". You will see what the bot knows about you, and for most people the answer is rather short.

If you run a server yourself, put the command into your rules or pin it. One sentence is enough: "You decide what the bot counts about you, with /privacy stats." People who are asked say yes surprisingly often, by the way.
