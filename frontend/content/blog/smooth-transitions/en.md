# Transitions nobody notices
Between two songs there is one second in which an evening can tip over. What tempo, key and energy have to do with it, and which part the bot does for you.

Listen to the people in a voice channel when a song ends. The talking often dips at that very moment. Somebody says "right then", somebody gets up. If the next song fits, everyone is chatting again two bars later. If it doesn't, someone asks who picked this.

DJs put a lot of work into those seconds. You can borrow the idea without buying their equipment. All it takes is a little thought, before the evening begins, about which songs get to stand next to each other.

## Tempo, or what your foot thinks

When a new song starts, your foot is still tapping to the old one. If the two are close, it slides across without a fuss. If they are far apart, it trips.

Count along with each song for 15 seconds and multiply by four. As a rough guide:

| Difference | What it feels like |
| --- | --- |
| Up to 5 beats | Hardly anybody notices |
| 5 to 10 beats | A gentle push, usually pleasant |
| 10 to 25 beats | A step in the dark |
| Exactly half or twice as fast | Works surprisingly often |

The last row is an old trick. A song at 140 beats leads softly into one at 70, since your foot may go on tapping at the speed it had. Every second tap now simply lands between two beats. That way you can bring a fast evening down without anyone hearing the brakes.

![The skull next to a giant pair of headphones](scene:sound)

## Key, or what your stomach thinks

Now and then two songs share a tempo and still don't get along. The key is a likely suspect. It is the set of notes a song is built from. When two songs have most of their notes in common, the second one sounds like a continuation. When they share only a few, its opening seems crooked for a moment, although nobody is playing a wrong note.

There is a test that works without any theory. Keep humming the last note of the old song while the new one begins. If your note feels at home, the pair is fine. If you want to get rid of it at once, it isn't.

For those who like to know: C major and A minor use the same notes, which makes them good neighbours. C major and G major differ in a single one. C major and F sharp major have next to nothing in common, and you can tell. Many music sites list the key and tempo of a song if you would rather look it up.

All this matters most when songs follow each other closely. Leave two seconds of quiet between them, and the ear has half forgotten the old note.

## Energy, or what the room thinks

Two songs at 120 beats can have very different amounts of power. One is a voice and a guitar, the other has a whole brass section. Give every song a number from one to five, where one is candlelight and five is the moment somebody climbs on a chair.

On the way up, take one step at a time. On the way down, two are allowed. Jumping from two to five startles people. Dropping from five to three lets them breathe.

It is the edges that count here. Ask how one song stops and how the other one starts. A quiet piece may finish with a bang, and some party hits need half a minute to wake up.

## Songs have different doors

Some endings fade away. The chorus keeps going and gets quieter until it is gone. Almost anything with a soft start can follow.

Others stop on one last hit. The gap afterwards is hard, so choose something that is there from the first instant. And then there are songs with thirty seconds of applause or silence stuck to the end. Save those for the end of the night, when they are in nobody's way.

To hear how a song finishes, jump there beforehand:

```command
/timeshift 3:10
```

Two words per song are enough for your notes, one for the front and one for the back. "Soft, bang." "Drums, fades."

![The queue in the player](shot:player)

## A small exercise with four songs

Say these four are waiting in no particular order. The songs are made up, the numbers are typical.

| Place | Song | Tempo | Energy | Front | Back |
| --- | --- | --- | --- | --- | --- |
| 1 | Disco with brass | 118 | 4 | There at once | Fades |
| 2 | Quiet pop | 96 | 2 | Soft | Fades |
| 3 | House | 124 | 5 | Drums only | Drums only |
| 4 | Funk | 106 | 3 | Drums | Last hit |

From the disco song to the quiet one, the energy falls by two and the tempo by 22 beats. Then everything leaps up to 124. You could get seasick.

Try pop, funk, disco, house. The jumps shrink to ten, twelve and six beats, and the energy climbs by one each time. The funk song ends on a hit, and the disco song is there at once to catch it. Two moves will do:

```command
/move 1 4
/move 2 4
```

Each command names the place a song has now and then the one it should have. In the [Control Panel](/control-panel) you drag the songs with a finger or the mouse instead.

## What the bot takes off your hands

From the [Pro](/pricing) plan on there is a switch called "Fade between songs". In roughly the last two seconds, the current song gets quieter. Then it is over. The next one starts softly and needs about as long to reach the old volume.

You may know this differently from DJs, who let both songs play together for a while. The bot doesn't do that. One song comes after the other, and they never overlap. Nor does it match the tempo or shift the key. It takes the sharpness off the edges and leaves the order to you.

There is an upside. Two songs that never sound at the same time can't clash directly, so your ear is more forgiving about the key.

It helps to know two more things:

- When somebody skips a song, it is gone at once. It only gets quieter at its real end.
- To try the switch out, let a song play all the way through. If you jump towards the end with `/timeshift`, the timing of the fade is no longer right.

> **Skull:** My own transition was rather abrupt. Nobody asked about the key.

## Without Pro

Each song then follows the last one just as it was recorded. Everything above about the order still works. Look for more songs that fade out by themselves, because they bring their own transition along.

For albums that is the better choice anyway. Someone decided how long the gap between two tracks should be, and on concert recordings the applause runs right across it. A fade would only cut into that. If you are planning an album evening, switch it off.

## When a break is right

Two hours without a single edge make people sleepy. A crash is welcome now and then, provided you mean it. After the high point of the evening, a very quiet song can be lovely precisely because nobody expects it. And when everyone is staring at their phones, try an opening they all recognise within a second.

![Four friends with headphones on the sofa](scene:crowd)

Once an hour is plenty. Just don't press `/shuffle` afterwards, or all your work was for nothing.

You can check the result next time without asking anybody. When the song changes, listen to the people. If someone talks straight through it and finishes their sentence, you got it right.
