# A birthday in the voice channel
A party for somebody who lives far away, with a surprise, a bit of preparation, and a quiz that only your group can play.

Your friend is turning thirty and lives six hours away by train. There is a chat where everyone will write "happy birthday" with a little cake. That is sweet, and it is over in four minutes. You can throw a proper party on Discord as well. It only takes one person to prepare it, and today that's you.

![Four friends with headphones on the sofa](scene:crowd)

## One week before: collect the songs

Write to every guest separately with one question: "Which song makes you think of him, and why?" Don't ask in the group, or the second person copies the first. You are after stories, and you will get songs with them that nobody else would have thought of. The one from the car that kept breaking down. The one from the school leaving party. The one he once fell asleep to.

Write down a sentence for each. Ten to fifteen songs are plenty.

Then collect the links in a public playlist at a music service, so that you only have to paste one line on the night. Listen to a few seconds of each, in case a karaoke version has slipped in.

## One day before: the room

Create a voice channel that only the guests can enter at first, and a text channel next to it. The surprise depends on him not wandering in by accident. Ask everyone to come half an hour before he does. A quarter of an hour will go on somebody looking for their microphone.

Check that the bot has everything it needs in the new channel. New channels come with their own permissions, and silence makes a poor present.

```command
/permissions
```

## 7.30 pm, the guests arrive

Some soft music, so that nobody has to talk into a void.

```command
/mood chill
```

Now settle three things. Who fetches him, what the excuse is, and which song plays when he walks in. Choose one with an opening that everybody recognises at once. Add it, skip whatever is still in front of it, and stop it in the first second:

```command
/pause
```

When he comes in, press play. Mute yourself a moment before that, because everyone is about to scream at the same time.

![The player with pause and play](shot:player)

## 8 pm, the moment

Let the song play to the end. You will feel the urge to move on, but he is sitting there not knowing what to do with his face. Three minutes is about right.

Then he gets a wish. Being the birthday boy, he also gets a DJ role for the evening. That takes you ten seconds and feels like a crown.

```command
/dj add-role
```

Take the role back tomorrow. Or let him keep it.

## 8.20 pm, your songs

Here comes the list from last week. Empty the queue with `/clear` first, or the quiet music from earlier is still in the way. The current song keeps playing. Then paste the link after `/play`. At each song, the person who picked it unmutes and tells their sentence over the first few bars. Turn it down a little, so that nobody has to talk against the music.

```command
/volume 35
```

Allow five minutes a song. Twelve songs make an hour, and that hour is what the evening is about. If one story sets off the next, pause and let it happen. Nobody ever said that the best thing about a birthday was how well it kept to the schedule.

## 9.30 pm, a quiz about him

The bot's quiz plays part of a song and offers four titles. Give it a saved playlist and it uses exactly your songs, so whoever listened earlier will win. For that your server needs [Starter](/pricing).

```command
/quiz start playlist:birthday
```

Without a plan you do it by hand, which is almost more fun. Read out the sentence somebody wrote about their song, but leave out the name. The others guess who it was. He guesses too, and he will be wrong.

![A quiz question in the chat](shot:quiz)

## 10.15 pm, cake

Yes, really. Ask everyone beforehand to have a slice of something within reach. Cameras on, one person lights a candle, all the others blow. Sing without worrying about the beat, because your voices arrive one after another over the internet anyway. It turns into a round that nobody planned.

If somebody has recorded a song for him, this is the time. The bot takes sound files such as MP3 or WAV:

```command
/playfile
```

## From 10.30 pm, party

The official part is over. Turn it up and let everyone add what they like. With a lot of guests, two things in the [Control Panel](/control-panel) are worth using: "Take turns", which gives everybody one song in turn, and the party view for anybody with a television nearby.

When the first ones go to bed, play the opening song once more. It ties a bow round the evening.

## What stays

| Keepsake | How | Plan |
| --- | --- | --- |
| The list of songs | Look under "History" in the Control Panel | Free |
| The evening as a playlist | A button below the summary, or in the history | Starter |
| The stories | Post your notes in the text channel | Free |

![The history with the songs of the evening](shot:history)

The third one is the best. Send it to him the next morning, song by song, with the sentence below each. A year from now, when everybody writes "happy birthday" again, he will still know who thinks of him at which song.

> **Skull:** I celebrate the day I died. It's much the same, just without candles.
