# Your very first button
One key, one line of text, and your computer skips a song. You don't even have to know how to program yet.

Sooner or later you will want a big red button on your desk that skips the song. Nobody needs one. Everybody wants one. [Pro](/pricing) makes it possible, since it includes the [API](/glossary#api), a door for programs of your own.

## 1. Get the key

Open "API keys" in the [Control Panel](/control-panel) and press "Create key". Name it something like "Red button" and allow it to read the queue and to change it. It is shown exactly once, so copy it right away.

Treat it like the key to your house. It belongs in a program on your own computer and never in a website that other people can open.

## 2. The first call

Start a terminal, that black window everybody is scared of. Put in your key and send this:

```text
curl "https://vectobeat.uplytech.de/api/v1/queue" \
  -H "Authorization: Bearer YOUR_KEY"
```

You get back some text with the current song and everything that is waiting. Congratulations, you have just used an API.

## 3. Now with consequences

Make sure there is music playing, and then:

```text
curl -X POST "https://vectobeat.uplytech.de/api/v1/player/skip" \
  -H "Authorization: Bearer YOUR_KEY"
```

In the voice channel the next song begins. If anyone asks who did that, it was you.

![The player accepts the call](shot:player)

## 4. Turn it into a button

Two ready-made templates are waiting in the Control Panel under "Connections".

| Device | What it can do then |
| --- | --- |
| Stream Deck | One action for each key, such as pause or skip. You need the plugin "Web Requests" for it. |
| Home Assistant | Knows the current song and can pause it, for example when the doorbell rings |

We mean that second line. Somebody rings, the music stops, you hear the parcel arrive. The future has been worse.

## If the answer looks like trouble

- **401:** The key is wrong. Usually the last character got lost while copying.
- **403:** The server doesn't have Pro, or the key isn't allowed to do this.
- **409:** You did everything right, there is just no music playing.

You may send a hundred calls a minute. With one finger on a red button you won't get there, we did the sums. The [page for developers](/developer) lists everything else that is possible.
