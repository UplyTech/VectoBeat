# Karaoke in the voice channel, a whole evening of it
From sound check to final chorus: how to sing together when everybody is sitting in a different room.

Singing over the internet has one catch, so let's get it out of the way. Your voice and the music take different amounts of time to reach the others. Two people cannot sing neatly in unison. One person singing while the rest listen and then cheer works very well, and that is what this evening is built around.

![The skull next to a giant pair of headphones](scene:sound)

## Before you start

You need a voice channel, a text channel next to it, and five songs you are sure everybody knows. The bot finds the lyrics by itself. They come from LRCLIB, an open collection on the web that stores the exact second for each line as well as the words.

It covers a lot of songs, but not all of them. So try your five openers in the afternoon. You can do that alone in ten minutes: start a song, then type

```command
/karaoke
```

and see what turns up in the chat. If the bot tells you it found no lyrics with times, try another version of the song or pick something else. Make a note of the ones that work.

## What you will see

The bot posts a single message, and it moves along with the song. The line to sing now is large. The previous one sits above it in small print, and the next three are below, so nothing takes you by surprise. Lines change a moment early on purpose, because you have to read before you can sing.

![Lyrics line by line in the chat](shot:karaoke)

Karaoke stays on when the next song begins. The same command switches it off again and removes the message.

## Sound check, fifteen minutes early

This part decides whether the evening is fun. Go through the list together.

1. **Headphones for everyone.** If somebody plays the music through speakers, their microphone picks it up again and you all hear it twice.
2. **Singers turn off noise suppression in Discord.** It was made to let speech through and remove everything else, and a long note looks a lot like a vacuum cleaner to it. The switch is in the settings under "Voice & Video".
3. **Keep the music below the voice.** Start low and turn it up slowly until you can hear both.

```command
/volume 40
```

4. **Mute yourself unless you are singing.** That isn't rude. You are giving somebody the stage.

If one person wants the music louder, there is no need to change it for the whole channel. Right-click the bot in the voice channel, or hold it on a phone, and you get a slider that only affects your own ears.

## Running order

**8 pm, warm-up without witnesses.** Play two songs and let everybody sing along at home, muted. It sounds silly and it works. Three minutes in, everyone has sung and nobody has heard a thing.

**8.15 pm, first singer.** That is you. Hosts go first, ideally with a song they are not very good at. It puts the bar where it belongs.

**8.20 to 9.15 pm, the round.** Everybody adds one song with `/play` and sings when it comes up, so the queue doubles as the list of singers. The player shows who asked for the song, which tells you whose microphone should be on.

To stop anyone from being up three times in a row, open "Sound and queue" in the Control Panel and switch on "Take turns". Then it is one song per person in turn, no matter who types fastest.

**9.15 pm, break.** Ten minutes without lyrics. Get a drink, talk, choose new songs. Leave something quiet on, `/mood chill` for example, so everybody can tell that the evening is not over.

**9.25 pm, pairs.** Unison is out, but trading lines is fine. One of you takes the verses, the other the choruses. A small delay at the handover bothers nobody.

**10.15 pm, finale.** Every microphone on, one song that everybody knows, no attention paid to the beat at all. It will sound dreadful, and it is the bit you will still talk about next week.

## On the television

Two or three of you in the same room? Move the words from the phone to the big screen. The player in the Control Panel has a party view, with cover and lyrics large enough to read from the sofa.

![The party view with cover and lyrics](shot:party)

## When something goes wrong

**The words are early or late.** You probably have a different version of the song. A music video with a long opening scene does not have the same timing as the album track. Search again and choose another recording.

**No lyrics at all.** Titles with extras such as "Live at" and a year are harder to match. The album version helps here too. For very new or very small songs, it may be that nobody has written the lyrics down yet.

**The singing sounds chopped up.** Go back to step two of the sound check. It is almost always noise suppression.

**Nobody dares.** Do a round of spoken karaoke. Reading out a chorus as gravely as a poem is an art of its own, and singing feels easy afterwards. A smaller audience helps too. Three people thaw faster than twelve.

> **Skull:** I have no lungs and no throat, and I still join in. What is your excuse?

Karaoke is part of every plan. If you would rather guess songs than sing them, the [guide to quiz and karaoke](/guide/quiz-karaoke) covers both.
