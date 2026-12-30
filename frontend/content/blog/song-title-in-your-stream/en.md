# The song title in your stream
Cover, title and artist at the bottom of the picture, without any typing. Setting it up takes about as long as one song.

Every streamer knows the question: "What song is this?" It arrives in the middle of a boss fight, and by the time you answer, the next song is on. The overlay gets there first. It costs nothing.

## Setting it up

1. Open the settings in the [Control Panel](/control-panel), go to "Connections" and press "Create an address" at the overlay.
2. In OBS, press the plus below your sources and pick "Browser".
3. Paste the address, set the width to 800 and the height to 160, and drag the box to a corner where it covers nothing important.

Any song will do for a test:

```command
/play
```

A few seconds later the title slides in. A thin bar beneath it shows how far the song has got. When nothing is playing you see nothing at all, because the background is transparent.

![Settings for name and look](shot:look)

## Small variations

Is your camera in the bottom left corner? Then send the title to the other side, with something extra at the end of the address.

| Add this | And it |
| --- | --- |
| `?side=right` | Moves to the right |
| `?cover=0` | Leaves out the picture |
| `?side=right&cover=0` | Does both |

Very long titles are cut off at the end. With classical music, that can cost you the third movement.

## Keep the address to yourself

OBS can't sign in, so the address has to work without an account. Anyone who has it can see what you are playing, although they can't control anything. If it ever shows up on screen, press "New address" and put the fresh one into OBS. The old one stops working.

## What it doesn't solve

An overlay names a song. It doesn't give you permission to play it on a stream, that depends on the song. For music that has been released for this purpose, there is a streamer mode under "Sound and queue".

While you are at "Connections", have a look at Twitch as well. Your account can post each new song in the chat, which helps everyone who is listening with the picture out of sight.
