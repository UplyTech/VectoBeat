# Music sources and rights: pre-check

Issue #22, checked on 31 December 2026. This is a list of open questions with sources, not legal advice. **A lawyer for copyright has to look at it before the bot is offered in public, and again before anything is sold.**

There are two separate questions for every source: do the terms of the service allow it, and who holds the licence for the music that is heard?

## 1. What the services say

| Source | In VectoBeat | What the terms say | Risk |
| --- | --- | --- | --- |
| YouTube | off by default (`YOUTUBE_ENABLED`), fully built in | Google sent letters to the two largest music bots in 2021, Groovy and Rythm, because they broke the terms of service. Both stopped ([9to5Google](https://9to5google.com/2021/09/13/youtube-nukes-popular-groovy-bot-discord-music-service-for-breaking-platforms-tos/)) | high |
| Spotify | only titles and artists are read, the sound never comes from Spotify | Metadata needs a link back and must not be a product of its own. Streaming is for Premium subscribers, and selling a streaming app is not allowed ([Developer Policy](https://developer.spotify.com/policy)). A new version counts from 7 January 2027 | medium: check whether finding a song somewhere else by its Spotify data is allowed |
| SoundCloud | on | The interface needs a registered app, and content belongs to whoever uploaded it ([API terms](https://developers.soundcloud.com/docs/api/terms-of-use)). The general terms forbid building an own streaming service with their players ([terms](https://soundcloud.com/terms-of-use), German law applies) | medium to high |
| Deezer, Apple Music, Bandcamp, Twitch, Vimeo | on, through Lavalink | not checked one by one | open |
| Radio (Radio Browser) | on | The directory is open, the licence is held by each station for its own programme. Playing it on in a voice channel can be a use of its own | medium |
| Files from members | on | Whoever uploads is responsible (terms of VectoBeat). Needs a way to report and a quick removal | medium |
| Free music (NoCopyrightSounds, Incompetech) | streamer mode | allowed if the artist is named; the bot does that | low |
| Demo songs on the website | made by us | own work | none |

## 2. Public or among friends?

Music is played to the public as soon as it is meant for several people who are not connected by a personal relationship (§ 15(3) UrhG, [IHK](https://www.ihk.de/bochum/hauptnavigation/branchenbetreuung/dienstleistung/tourismus-und-gastgewerbe/gema2-6704670)). A voice channel with five friends is probably private. A server that anyone can join is probably public, and then somebody needs a licence from GEMA, and for the recording from GVL or the label.

Questions for the lawyer:

- [ ] Who plays the music, VectoBeat or the person who types the command? The Regional Court of Munich held the operator of a web radio recorder responsible (judgment of 6 February 2019, 37 O 484/18)
- [ ] Does it change anything that VectoBeat takes money for plans? The plans sell functions, not songs, but many terms forbid any commercial use
- [ ] Is there a GEMA tariff that fits, or is an agreement of its own needed? Rythm came back in 2024 with licences from labels and publishers
- [ ] Which sources may stay on at the start, which only after an agreement?
- [ ] Is the wording in the terms of VectoBeat enough, by which the owner of a server is responsible for the licence?

## 3. What is already built for the careful way

- YouTube is off until the owner switches it on in the team area. The website, the bot and the price list then speak of the other sources only.
- Every other source is switched off for all servers in the configuration of Lavalink (`lavalink.server.sources`, for plugins `plugins.lavasrc.sources`). Without SoundCloud the search by title finds nothing, links, radio and files keep working.
- Streamer mode plays only free music and names the artist.
- The bot stores no sound. Everything is streamed, and only titles and links stay in the history.
- Lavalink plugins get a fixed version (`docs/INSTALL_LAVALINK.md`), so that no new source appears by an update.

## 4. The careful way to start

1. Free music, radio and own files on, everything else off until the lawyer has answered.
2. Write to SoundCloud and ask for permission as a registered app.
3. Ask GEMA for a tariff, with the number of servers and listeners.
4. Only then switch on `PAYMENTS_ENABLED`.
