# How the skull was built
You can spin it, it nods while you wait, and it gets a fright when you do. Behind that are one formula, a few dozen pictures and a trick.

Go to the home page and poke it. You can spin it round with a finger, and it complains when you tap it. You might take it for a 3D model that your browser draws live. It isn't. What you see are photographs, dozens of them, of something that never existed.

![The skull in front of a shelf full of records](scene:shelf)

## A skull made of maths

The figure is made in Blender, a free 3D program. People usually push and pull a lump with the mouse there until it resembles something. Ours is a program instead. A Python script describes the skull, and Blender carries it out.

The idea behind it is distance. For any point in space you can work out how far away the surface is. With a ball that is easy: distance to the centre, minus the radius. A skull is a pile of such simple shapes. One big squashed ball for the back of the head, a smaller one for the face, sausages for cheekbones and brows. Between them sits a bit of maths that makes two shapes melt into each other, the way two drops of water do when they touch.

Eye sockets, nose and mouth are taken away again by the same method. Finally an algorithm with the lovely name "marching cubes" looks for every place where the distance is exactly zero and covers it with a skin of tiny triangles. That skin is the bone.

Faces are where this pays off. The shocked look when you poke it and the grin afterwards are not separate models. They are a handful of different numbers: wider mouth, higher brow, eyelid further open.

## Why every tooth is on its own

Make teeth in one piece and you get dentures. So the script places them one by one. It knows the curve of the mouth, walks along it, measures how the jaw is tilted at each spot and turns the tooth to match. The front ones are a little wider. When the mouth changes shape, they all move with it. The shocked face has four in a row instead of six, because a small round mouth has no room for more.

Then come the clothes. The hood is another formula, folds included. Add two cords, and of course the headphones in orange and violet, which it never leaves home without.

## Taking the photographs

The script sets up lamps: warm light from the front left, violet from the right, orange from behind. Blender works out how the light travels and saves a picture with a transparent background. Then the head turns a little and the shutter clicks again.

This is the full set:

| What for | Pictures |
| --- | --- |
| Once all the way round, for turning it with a finger | 24 |
| One nod, down and up again | 8 |
| Breathing while asleep | 4 |
| Shock, searching, joy | 3 |

There are three more with hats, because it dresses up when Halloween comes, and again around the turn of the year. All of them together stay below one megabyte. Your phone has nothing difficult to calculate. It shows one picture, then another.

## The trick with the turning

Twenty-four pictures for a full circle means one every fifteen degrees. That sounds like a flip book with too few pages. And yet it feels as if you were holding something heavy, and the reason is what happens when you let go.

While you drag, the picture changes every thirteen pixels. Let go, and the page remembers your swing. The head keeps turning and loses a few percent of its speed every moment, like a spinning top on a carpet. Just before it stops, it takes the shortest way round to the front and ends up facing you. A skull that comes to rest with its back to you would be rude, after all.

Your finger decides whether you are turning or poking. If it moves less than seven pixels, that was a poke. The figure hops, the shocked face appears for three quarters of a second, then it grins. It has four sentences for the occasion. The fifth time, it starts over.

![The player with its turning record](shot:player)

## Sleeping and nodding

Away from the home page it has proper jobs. When a page takes a little longer to load, it nods to itself at 112 beats per minute, a comfortable tempo for waiting. When something goes wrong, it gets a fright along with you. And on a page that doesn't exist, it stands in the dark with a magnifying glass and looks for it.

If the bot can't be reached, it sleeps in the Control Panel. The four sleeping pictures fade into one another, each resting on top of the last for a moment, and that is the breathing. One breath made of four photographs. Watch the shoulders next time. They rise too.

> **Skull:** Nodding all day is bad for the neck. Luckily I don't have one.

## When nothing should move

Movement on a screen makes some people dizzy, and many devices have a setting for that. With it switched on, nothing nods or breathes any more, and you get one calm picture. You can still turn the head. It just goes straight back to the front instead of rolling on. There is the same switch in your [account](/account), in case you only want things quieter here.

The home page also starts with a single picture of it. The other 23 sides arrive when somebody reaches for it. If you never play with it, you never download them.

## What about the pictures in this blog?

They come from the same scripts. The table, the lamp, the mixing desk and the old radio are objects that exist as short programs too. Making a new scene means choosing a colour for the wall, putting two things on the table, turning the head and letting the computer get on with it.

![The skull at the mixing desk](scene:mixer)

If you are curious what else we work with, there is a list under [Technology we use](/technik). You can also have the bot talk like the skull. Open "Name and look" in the Control Panel and look for the tone. It is no friendlier there than it is here.
