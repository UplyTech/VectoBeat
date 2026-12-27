# Statistics, recap and personal data

The bot keeps what is needed for the pages Statistics, History and Share of the Control Panel. Everything is in Redis. The code is in `bot/src/services/listening_stats_service.py`, `recap_service.py` and `panel_service.py`.

## What is stored and for how long

| Data | Key | Refers to a person | Kept |
| --- | --- | --- | --- |
| Song history: title, artist, time, Discord ID of whoever added the song | `panel:history:<server>` | yes | The last 500 songs of a server |
| Sums per day: songs, playing time, songs per hour, title and artist | `panel:stats:<server>:d:<day>` | no | 65 days |
| Sums per month: the same, and the first song | `panel:stats:<server>:m:<month>` | no | As long as the bot is on the server. After the end of a month the 200 most played titles and artists stay |
| Cover and link of the counted songs | `panel:stats:<server>:songs` | no | As long as a sum contains the song |
| Songs per person and day | `panel:stats:<server>:people:d:<day>` | only with consent | 65 days |
| Songs per person and month | `panel:stats:<server>:people:m:<month>` | only with consent | 400 days |
| Consent with its date, and the list of the person's counters | `panel:stats-consent`, `panel:stats-person:<id>` | only with consent | Until it is withdrawn |
| Shared playlists: name of the playlist and the server, songs without IDs | `playlist-share:<code>` | no | 30 days |

When the bot leaves a server, history and statistics of that server are deleted after 30 days (`server_left`). If it comes back before that, they stay.

The first time a server is counted, the songs that are still in its history are added to the sums, without people. The page says since when there are numbers.

A day ends at six in the morning in the time zone of the server, so the night belongs to the evening before.

## Personal statistics

They are off. Everyone decides for themselves, and the choice applies to every server:

- in Discord with `/privacy stats on|off|show|delete`
- on the website under Statistics, or in the account under Privacy (`POST /api/account/music-stats`)

Without consent a person is only part of the sums. The page then shows "Everyone else" and no name.

| Step | Effect |
| --- | --- |
| `on` | Songs count under the own ID from now on. Nothing is counted retroactively. |
| `off` | Counting stops, and the counts so far are deleted at once. |
| `show` | Shows the choice, its date and the number of songs per server. |
| `delete` | Like `off`, and the own ID is removed from the song history of every server at once. |

Deleting an account on the website also runs `delete`. If the bot cannot be reached at that moment, the error is logged and the step has to be repeated by hand.

## Recap

The pictures are drawn in the browser from the sums. They carry song titles, artists, times and numbers, no names of people. If a server has switched it on, the bot posts one message on the first of a month at noon in the chosen channel. In December it is about the whole year.
