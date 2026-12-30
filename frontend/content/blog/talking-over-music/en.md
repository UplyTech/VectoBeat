# Talking over music
Background music is cosy until somebody says "what?". A few numbers and a second channel make room for both.

Here is a simple test for whether your music is too loud. Spend five minutes counting how often someone says "what?" or "sorry?". If you get to three, it is.

## Finding your number

Put on a song that everybody knows and talk the way you normally do. Meanwhile one of you turns the volume down in steps of ten until every word comes through. Most groups end up somewhere around 30.

```command
/volume 30
```

Save that as your starting volume and you will never have to look for it again:

```command
/profile set-volume 30
```

## People are louder than music

For four of you, that's it. When more arrive, more of them talk at once. The [Control Panel](/control-panel) has a switch for this under "Automation", called "Quieter with more people". The bot then checks how many are there and holds back:

| In the channel | Volume compared to usual |
| --- | --- |
| Up to 3 | Unchanged |
| 4 to 6 | 80 percent |
| 7 to 10 | 65 percent |
| 11 or more | Half |

When people leave, the music comes back up. Anybody who moves the slider by hand has the final say. The bot isn't listening to you while it does this. Counting heads is all it can do.

![Quieter with more people, under Automation](shot:automation)

## Music that stays out of the conversation

Volume is only half the story. A voice in the song and a voice in your headphones compete for the same space. Without singing, the music can be noticeably louder before it gets in the way. That makes `/mood focus` a good choice, even if nobody intends to focus on anything.

## To each their own

One person can't hear well, the next wants more music. You don't have to change it for everybody. Right-click the bot, or hold it on a phone, and each of you has a private slider.

## Two rooms

Beyond eight people or so, sliders are no use, because there are two conversations going on. Do what every house party does and put the music in the living room and the talking in the kitchen. Create a second voice channel and call it exactly that. You can guess where everyone will end up standing.

![The skull with a letter and a speech bubble](scene:mail)
