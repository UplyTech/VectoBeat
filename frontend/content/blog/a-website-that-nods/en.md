# A website that nods along
Five people on a sofa, two lamps and one rule: never more than three changes of light per second. A look behind the home page.

Near the top of our home page five friends are sitting on a sofa. Everything is grey and nobody talks. Then you press play. Colour floods the room and all five of them start to nod, on the beat, with each of the four songs we keep there.

It looks like a small thing. It wasn't. In a browser, music and pictures know nothing about each other. One comes out of a loudspeaker and the other out of a film, and each goes by its own clock.

![The skull next to an old radio](scene:radio)

## One short film for four songs

The film of the sofa is two seconds long and runs in a circle. In those two seconds everybody nods four times, which makes 120 beats per minute. Lovely, if only all music ran at 120.

| Song on the home page | Beats per minute | The film runs |
| --- | --- | --- |
| Low Tide | 78 | At two thirds of its speed |
| Last Train Home | 104 | A bit slower |
| Rooftop Static | 122 | Nearly as recorded |
| Loose Cable | 132 | A tenth faster |

So we change the speed of the film. There is only one of it, and it goes faster or slower depending on the song. As a side effect the five look sleepy with lo-fi and slightly overexcited with rock. True to life, if you ask us.

## Why that isn't enough

Start two clocks at the same moment and they will drift apart. Film and sound do the same. A minute in, the sofa nods a touch too late, and few things look sadder than people nodding a touch too late.

For that reason the page checks, with every single frame, how far into the beat the music is. The music is always right and the film has to adjust. If it lags, it speeds up for a moment. If it is ahead, it dawdles. It never jumps. You would spot a jump immediately, whereas a little catching up goes unnoticed.

The same page has a turntable that you can move with a finger. While you hold the record, the sofa is left alone. Five people nodding backwards was more than we wanted to put anyone through.

## Two lamps and a limit

Nodding calls for lights. There is an orange lamp on the left and a violet one on the right, and they take turns on the beat. At this point it gets serious for a moment, because fast flashing can trigger seizures in some people.

The guidelines for accessible websites contain a well-known rule about it. Nothing may flash more than three times within one second. We stay well below that, in two ways.

**By number.** The light changes three times a second at the very most, and it takes a change and back again to make one flash. At 132 beats per minute we get about two changes a second. Should we ever add a song at 180, the light would skip every other beat of its own accord.

**By brightness.** Both lamps are about equally bright. When one goes and the other comes, the room changes colour without getting dark. The light wanders more than it blinks.

> **Skull:** Real clubs don't bother with that. It's why everyone in there wears sunglasses.

## If you would rather have it still

Pages that wobble make a lot of people feel sick or unable to concentrate. Phones and computers have a setting for this, usually called "Reduce motion". With it switched on, the sofa stays still. You get the colour and the music all the same.

Your [account](/account) has the same switch, in case it is only our pages that you want calmer. It takes effect before the page is drawn for the first time. Nothing twitches and then stops, looking guilty.

## What you don't see

The film is loaded only once you press play. When you scroll on and the sofa leaves the screen, it stops. A nod that nobody sees just costs battery.

And the music? Four small files, which we calculated ourselves. It is the reason why we know the tempo so exactly. We never had to measure it, because we were the ones who wrote it in.

## What about the Control Panel?

You may be wondering why the record in the [Control Panel](/control-panel) turns while nothing there blinks on the beat. There is a plain reason. Your songs come from all over the place, and none of them arrives with a label saying how fast it is. We could guess. But a light that is almost on the beat would be worse than one that never tries.

![The record in the player](shot:player)

The party view for your television therefore does something else. It has four lamps that swing slowly. One sweep takes between 17 and 26 seconds, and each lamp keeps its own time, so the picture hardly ever repeats. They get their colours from the cover. With a new song, they drift over to the next colour in a little more than two seconds. After an hour of party you only notice that the room feels alive, and you couldn't say why.

![The party view and its light](shot:party)

## The one who is always in time

Somebody here nods without any music at all. When one of our pages takes longer to load, you see the skull, and it nods at 112 beats per minute. That is about the pace of somebody walking down the street in a good mood. Waiting should feel as if something were just about to happen.

## Check our work

Go to the home page, start "Low Tide" and count the nods for fifteen seconds. Multiply by four and you should land close to 78. Switch to "Loose Cable" afterwards and watch the sofa take a moment to collect itself.

If you then want to hear it on your own server, you can have real songs and real people. They will have to do their own nodding, though.

```command
/play house classics
```

The tools we built all of this with are listed under [Technology](/technik). And if something flickers that shouldn't, please [tell us](/support-desk). It is a subject on which we like to be quick.
