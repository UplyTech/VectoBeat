# Game night with music, from the lobby to the last match
Music between rounds, peace when it gets close. A plan for four to ten people, with every command you need.

Final round, one against three, somebody whispers "behind you", and right then the chorus kicks in. Everyone shouts "turn it off", and that is the end of music for the night. You can prevent it by sorting out the volume beforehand, so that is where we begin.

![The skull on the sofa, popcorn within reach](scene:sofa)

## Beforehand: two minutes of work

Choose a starting volume that people can talk over. From then on it applies every time you meet.

```command
/profile set-volume 40
```

Next, decide who is at the controls. Four people need no rules. Ten do, because somebody is always dead and has time for nonsense. Give your regulars a DJ role. They can skip and turn it down, while everybody else simply adds songs.

```command
/dj add-role
```

Have a look at microphones as well. Anyone who plays the music through speakers sends it back into the channel a second time. Headphones fix that. So does push-to-talk.

## 7.45 pm, the lobby

The first ones drift in. One of them is still downloading an update, 40 gigabytes, naturally. Right now the music can be the main thing.

```command
/mood gaming
```

This gets you a mix of electro, drum and bass, instrumental synthwave and orchestral pieces with big drums. Hardly any of it has singing, and there is a reason: words in a song and words in your headset get in each other's way.

## 8.15 pm, the first round

One command before the start, and the music steps back.

```command
/volume 25
```

It will seem too quiet. That is the idea. You notice it in calm moments, and as soon as somebody speaks it is gone.

If one person wants silence and another wants it twice as loud, leave the shared volume alone. Everybody can adjust the bot for themselves: right-click its name in the voice channel and move the slider.

## Which music for which game?

These are starting points for your own lists, not laws.

| Game | Works well | Rather not |
| --- | --- | --- |
| Shooters with footsteps and callouts | Calm, very quiet, or nothing | Anything with hi-hats, they sound like steps |
| Racing | Drum and bass, synthwave, eurobeat | Ballads |
| Building and strategy | Lo-fi, jazz, film scores | A new mood every two minutes |
| Party games on the sofa | Disco, house, the nineties | Sad songs after a defeat |
| Horror | Nothing | Everything |

We mean it about horror. Somebody worked hard on that silence.

## Build it once, use it every week

After two or three evenings you know which songs keep coming back. Turn them into a list that is only for playing. Thirty tracks last about two hours, and with the volume low nobody notices when it starts over.

```command
/loop Queue
```

This way the first song follows the last. When you collect, watch out for one thing: an even level. A track that starts softly and explodes after a minute does more damage in a match than one nobody likes.

You can save the list on your server with [Starter](/pricing). Without a plan, keep it with a music service and paste the link after `/play` each time.

## 9.30 pm, the break

After two hours the mood dips, usually before anyone notices. Stop for fifteen minutes, all of you at the same time. Turn it up and let everyone request a song.

```command
/volume 70
```

If you'd rather stay in your chair, play a quick quiz. Five songs, four answers to choose from, two points for the fastest correct one. It takes a bit over two minutes.

```command
/quiz start rounds:5
```

![A quiz question with four titles](shot:quiz)

Your own music returns afterwards, at the same spot.

## 10 pm, it is getting crowded

Friends of friends have arrived. From four people on, the bot can get quieter by itself as more join, down to half the volume. It only counts heads and listens to nobody. The switch is in the [Control Panel](/control-panel) under "Automation" and is called "Quieter with more people".

Have you split into two groups by now? Then keep in mind that the bot can only sit in one voice channel at a time. The second group plays without music or drops by during breaks.

To save people from asking what is on, look under "Sound and queue". There is an option that shows the title right at the voice channel.

## 11.30 pm, the last match

There is always one more last match. Announce it with a song that is reserved for this moment. Three weeks from now everybody will know from the first bar, and you won't have to say a word.

```command
/play your closing song
```

When the evening is over, `/stop` ends it. If at least five songs have played, you get a short summary with the number of songs, the playing time and the one that came up most. On [Starter](/pricing), a button below turns it into a playlist.

![Recent songs in the history](shot:history)

## If somebody is streaming

Then the audience hears your music too, and many platforms can be difficult about that. "Sound and queue" has a streamer mode for this case. With it switched on, the bot only plays free music from two sources we have checked, and it shows you the credit to put into your stream's description. What nobody can give you is a guarantee that a platform never mutes anything.

## Three things you only learn after a few evenings

**Nobody skips during a match.** Agree on it in advance. A bad song lasts three minutes. Arguing about it takes longer.

**Whoever dies picks the next song.** Waiting turns into a reward. The downside is that you hear a lot from your worst player.

**Silence is allowed.** When everyone is concentrating, take a break from music too. `/pause` stops it, and `/resume` carries on as if nothing had happened.

> **Skull:** I lose every game. No thumbs. My music is good, though.

All of this works on the free plan. There are more ideas for clans and squads on the page for [gaming servers](/use-cases/gaming).
