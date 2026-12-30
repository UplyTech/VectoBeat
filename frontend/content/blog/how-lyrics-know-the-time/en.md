# How lyrics know when it is their turn
Behind every line that follows a song is a simple file anyone could write. Plus half a second of cheating.

Line after line, always at the right moment. You might think the computer is listening. It isn't. It reads what somebody noted down earlier with a stopwatch.

![The skull in front of a huge clock](scene:clock)

The format is called LRC, and it is almost touchingly simple. In front of each line, in square brackets, stands the minute and second at which it begins. This is what it would look like for a song we have just made up:

```text
[00:12.40] The coffee went cold and the bus has gone
[00:16.85] I left my umbrella out on the lawn
[00:21.10] And still it is turning into a good day
```

That's the whole trick. A program looks at how far the song has got, finds the last line whose time has passed, and prints it large.

## Who writes these?

People who like a song. Our bot gets lyrics from LRCLIB, an open collection. If somebody has added times there, the text runs along. If they are missing, the bot tells you so instead of guessing.

```command
/karaoke
```

![Lyrics running along in the chat](shot:karaoke)

## Why it is sometimes off

Times belong to one particular recording. In the music video somebody rings a doorbell before the band starts, and every line is twenty seconds out. The album version fixes that. The bot also compares the length of the song when it searches, which prevents the worst mix-ups.

## The cheating

If a line appeared exactly when it is sung, you would be late, because you still have to read it. So it turns up half a second early. Watch for it next time. It feels punctual even though it's ahead.

The chat has one more limit. Discord doesn't allow endless changes to a message, so the bot waits at least two seconds before the next one. With fast rap it has to skip lines. The party view in the browser has no such limit and shows them all.
