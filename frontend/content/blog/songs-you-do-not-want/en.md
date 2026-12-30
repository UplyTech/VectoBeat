# Songs you don't want to hear on your server
Every server has that one song. How to keep it out without locking up a few innocent ones along with it.

There is no point in naming it, or we will all have it in our heads for the rest of the day. You know which one you mean. Write it down and live in peace.

The block list is in the [Control Panel](/control-panel) under "Sound and queue", in the part called "Which songs may play?". It is free. You enter titles or artists and separate them with commas.

![The player, now without that song](shot:player)

## How it thinks

The bot compares every entry with the title and the artist of a song. Capitals make no difference, but it only looks for whole words. This is what follows from that:

| You write | It catches | It lets through |
| --- | --- | --- |
| Shark | "Baby Shark" | "Sharks" |
| Love | Anything with "Love" in the title, so a third of music history | "Lovely" |
| Love Shack | That very song | Other love songs |

Two words are therefore safer than one. Single letters are ignored, since they would have too many enemies. There is room for two hundred entries. If you need more, take a good look at your circle of friends.

## Where it applies

Wherever songs come in: with commands, in the browser, in playlists and in the quiz. When somebody adds a whole list, the bot leaves out only the blocked ones and says how many there were. Songs that are already waiting have to be taken out by hand:

```command
/remove 3
```

## The switch for explicit songs

Next to it you will find "Block explicit songs". It has a limit that you should know about. Music services don't tell the bot anything about age ratings. All it can do is read the title, where it might say "Explicit" or "Uncensored" in brackets. If there is no such note, the song plays.

For a server with children that isn't enough. A playlist of your own is the better way there, together with "Rights and DJs", where you can leave adding songs to the DJs.

![Who may add songs](shot:dj)

## Before you block something

Ask yourself whether the trouble is the song or how often it comes. If three times a night is too much but once is funny, a [vote](/features/votes-and-limits) does more than a ban. Forbidden songs tend to be sung.

> **Skull:** The only entry on my list is "Highway to Hell". The route is overrated.
