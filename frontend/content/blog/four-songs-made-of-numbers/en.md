# Four songs made of numbers
The music on our home page was never recorded. How to turn arithmetic into a bass drum, and into a guitar as well.

A website about music that makes no sound is a sad place. We couldn't simply play other people's songs there, because they belong to somebody. So we built four of our own, with no studio, no instruments and not a single recording. There is a Python script. You start it, and four pieces of music fall out.

![The skull next to an old radio](scene:radio)

| Piece | Style | Tempo | Length of the loop |
| --- | --- | --- | --- |
| Low Tide | Lo-fi | 78 BPM | just under 25 seconds |
| Last Train Home | Synthwave | 104 BPM | a bit over 18 seconds |
| Rooftop Static | House | 122 BPM | just under 16 seconds |
| Loose Cable | Rock | 132 BPM | a bit over 14 seconds |

Each is eight bars long and goes round in circles. On the home page you can put them on, stop them with a finger and drag them backwards.

## Sound is a row of numbers

A loudspeaker moves back and forth. You can write down where it is at any moment, and a CD does so 44,100 times a second. That is all digital sound is, a very long list of positions. Usually a microphone writes the list. Nothing stops you from calculating it instead.

An even wave gives you a note. At 440 swings per second it is the A that orchestras tune to. A pure note like that sounds like a hearing test. The fun begins when you bend waves, stack them or let them die away.

## A bass drum is a falling note

Hit a big drum with your hand. For an instant the skin is tight and the note is high, then it relaxes and the note drops. The script does the same sum. Its note starts at 190 swings per second and slides to 49 within a few hundredths of a second. At the very front sits a tiny burst of noise, four thousandths long, for the click of the beater. Together they go boom.

The other drums are really just noise, trimmed in different ways:

- **Hi-hat:** noise with everything but the highest frequencies removed, gone after a few hundredths.
- **Snare:** noise plus a short note, both slightly distorted together.
- **Clap:** three very short bursts about a hundredth of a second apart, then a tail. People never clap at exactly the same time.

## A guitar that starts at random

The string is the nicest part. When you pluck one, it gets an untidy push, and then only the vibrations that fit its length survive. In 1983 Kevin Karplus and Alex Strong published a wonderfully short recipe for that. Take a handful of random numbers, exactly as many as one swing is long. Play them in a circle. On every lap, replace each number with the average of two neighbours and make it a touch quieter.

Nothing else happens, and yet you hear a string that starts bright and fades dark.

For the rock piece, that sound goes through a curve that squashes the loud parts, which turns a plucked guitar into a distorted one. Then the top end is cut off, because a real guitar speaker can't reproduce it either. Put one on the left and one on the right, let them come in a few thousandths apart, and there is a band in the room.

![The skull with enormous headphones](scene:sound)

## Mistakes on purpose

If you calculate everything to the dot, it sounds like a sewing machine. So the script contains small inaccuracies. In the lo-fi piece the snare is three and a half hundredths of a beat late, and every second hi-hat drags even more. The notes of a chord start one after the other, like fingers that aren't all equally quick.

Then there are 420 crackles in random places. Chance inside a computer is never quite random, by the way. It begins with a starting number. Ours is 2021, the year VectoBeat began, so the crackles land on the same spots every time.

## A loop without a seam

A piece that starts over after sixteen seconds usually gives itself away at the join. Some echo is still hanging in the air and then it's cut off. In our script, whatever rings past the end carries on at the beginning. The tail of a cymbal lies underneath the first beat.

MP3 files have a habit of their own. They add a little silence at the front, and nobody can say how much. That is why there is a quarter of a second of the ending before the piece, and a quarter of the beginning after it. The record player on the page can start anywhere in that zone, and it always fits.

## Four neighbours, equally loud

At the end the script measures how loud each piece feels and brings all of them to the same value. Otherwise the rock would knock you off your chair after the lo-fi. The low end is reduced a little, since most people listen on a phone or laptop, and the file is done.

> **Skull:** The whole band fits into one script. Nobody is late for rehearsal, and nobody eats my crisps.

## Try it

Go to the home page, start "Rooftop Static", the house piece, and pull the bass on the mixing desk all the way down. What remains is piano and clapping, and suddenly you notice how hard the bass drum was working. Then do the same with the treble.

![The skull at the mixing desk](scene:mixer)

The bot doesn't have a mixing desk like that, but the player in the [Control Panel](/control-panel) offers a few sounds: more bass, clear voices and night. And once you have had enough of our four pieces, which is fair after forty laps:

```command
/mood
```

Those are real people playing.
