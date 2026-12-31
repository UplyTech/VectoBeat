# A quiz league over four weeks
How five minutes of guessing become a contest that people keep their evenings free for. With a table, themes and a final.

A single music quiz is over in five minutes. Somebody wins, somebody mutters about bad luck, and by the next day it is forgotten. A league changes that. Third place on a Wednesday suddenly has consequences for a Friday two weeks away.

You need no plan for it and no equipment beyond the bot. You do need a person who writes things down, because the bot only knows the points until a quiz ends. After that it has forgotten everything, and we mean that literally.

![A quiz question with four titles](shot:quiz)

## The outline

Four weeks, one fixed evening, about half an hour each time. No more than that. Leagues die of wanting too much.

A match day has three quizzes in a row with ten songs each. One of them takes a little over four minutes. Add breaks, cheering and objections, and there goes your half hour.

```command
/quiz start mood:party rounds:10
```

Four to twelve people make a good field. The ranking after a quiz has ten places. Anyone below that would probably prefer not to be mentioned anyway.

## Points for the table

The points from the quiz itself don't work well for a league, since one lucky night would put somebody out of reach. Convert them. Only the position counts.

| Place in the quiz | League points |
| --- | --- |
| 1 | 5 |
| 2 | 3 |
| 3 | 2 |
| Everyone else who plays | 1 |

That makes it worth staying to the end, and people who never win still collect something. If two are level, both get the higher number. It saves discussion, and discussion is the natural enemy of half an hour.

At the end, drop everybody's worst match day. People are allowed to be ill once.

## The calendar

Every week has a theme. The bot knows four moods, which is enough for four weeks of rising cruelty.

| Week | Theme | Difficulty |
| --- | --- | --- |
| 1 | Party | A warm-up, you know most of it |
| 2 | Chill | Meaner, a lot of it sounds alike |
| 3 | Gaming | Electronic, few vocals, plenty of guessing |
| 4 | Final | A bit of everything |

If you want it truly hard, play a round of "Focus", which is mostly music without singing. Telling one calm piano beat from another calm piano beat takes a person with an awful lot of spare time.

```command
/quiz start mood:focus rounds:10
```

![The skull with a question mark and a buzzer](scene:quiz)

## How a match day goes

**Ten minutes before,** remind people in the chat of the theme and the state of the table. Nothing draws a crowd like the news that somebody has overtaken them.

**To start,** everyone joins the voice channel and one person types the command. Ideally it is the same person every week, so that everybody knows whom to blame for the songs.

**After each quiz,** take a screenshot of the ranking. It appears as a message in the chat, but messages scroll away, and by the third one nobody can find the first.

**Between quizzes,** your own music carries on from the spot where it was interrupted. Two songs are enough of a break.

**At the end,** post the new table and pin it. Done by hand it looks like this, with names we made up:

```text
Quiz league, after week 2

1. Earworm        24
2. B-side         19
3. Chorus only    14
4. Offbeat         9
```

Do let people choose stage names. "B-side has just beaten Earworm" sounds like news.

## Rules to settle beforehand

1. Your first answer counts and there is no changing it. The bot takes care of this one.
2. No apps that recognise songs. Nobody can check, so it is a matter of honour.
3. If you are late, you join in the next quiz.
4. Giving away answers in the voice channel costs a point. Loud groaning is allowed.
5. If your internet fails, the quiz still counts. Harsh, but simple.

> **Skull:** A question about rule four. Does rattling count?

## The final

Everything is at stake in week four, so make sure that anything can happen until the end. Double the points. Somebody who arrives four points behind then still has a real chance.

Three quizzes again. The first uses Party and the second Chill, and the third one is special. If you have [Starter](/pricing), build a playlist for it. Everybody secretly hands in three songs, and one person collects them and saves them under an innocent name.

```command
/quiz start playlist:final rounds:15
```

Now all of you know a few of the songs extremely well, namely your own. The fun is in working out from the others who has been hiding a love of power ballads. Without a plan, use "Party" once more with fifteen songs. That gets loud as well.

Decide what happens if two people are level at the top. We suggest one short quiz of three songs, just the two of them, while everybody else watches in silence.

```command
/quiz start rounds:3
```

## The prize

Money spoils the mood. These prizes cost nothing, and people take them seriously all the same:

- A role on the server in a colour of its own, until the next league.
- The right to set the starting volume for a month.
- A song that has to be praised every time it plays.

Last place wins something too, namely the choice of theme for week one of the next league. Nobody drops out over a bad run that way, because the bottom of the table has become interesting.

![The history after a match day](shot:history)

## Afterwards

Take a month off. A league that never ends turns into duty, and duty is the opposite of a quiz. Meanwhile, look through the history for the music that played between the rounds and start collecting songs for the next final.

Rules and settings are summed up on the [page about the quiz](/features/quiz). If you now think that four weeks is a lot of effort for a role in a nice colour, wait until you are in second place.
