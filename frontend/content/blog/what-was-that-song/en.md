# What was that song last night?
Around eleven something wonderful was playing, and nobody remembers the name. You can have it back in half a minute.

"The one with the trumpet." You rarely get a better clue the next morning. Luckily the bot keeps records.

Open your server in the [Control Panel](/control-panel) and choose "History". The last 500 songs are there, sorted by evening. Whatever played at two in the morning still counts towards the night before, because that's how people remember it.

![The history with its search box](shot:history)

At the top is a search box. It looks through titles and artists, and also through the names of the people who added the songs. That last part is the trick. You may not know what the song was called, but you do know it came from Jonas. Type "Jonas" and 500 songs become twelve.

Got it? "Again" puts it back into the queue. So that it doesn't escape a second time, press the heart below the player message in Discord. It goes to your favourites.

```command
/favorites list
```

## Turn an evening into a list

Next to each evening you will find "As a playlist". The bot takes every song of that night, once each, in the order they played. It comes with [Starter](/pricing), and there is no easier way to build a playlist, since you have already done the work.

## Before you search: was it tonight?

Then a glance at the player will do. It shows the current song, and the queue shows the next ones.

```command
/nowplaying
```

![The skull with a question mark and a buzzer](scene:quiz)

## Who gets to see this?

People who manage the server, and the team they have invited. If you would rather not appear in the history any more, you can arrange that. This command takes your name out of the lists on every server. The songs stay:

```command
/privacy stats
```

Choose "delete" there. What exactly is stored is in the [privacy policy](/privacy).
