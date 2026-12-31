# Community

Everything lives in `frontend/lib/community` (rules and database), `frontend/components/community` (pages) and `bot/src/services/community_service.py` (Discord). Migration: `frontend/prisma/history/20261227120000_community`.

## Settings

| Variable | Where | Effect |
| --- | --- | --- |
| `COMMUNITY_GUILD_ID` | website and bot | Our own Discord server. Without it only the team can write in the forum. |
| `COMMUNITY_FORUM_CHANNEL_ID` | bot | Text or forum channel for new questions. Empty: none are posted. |
| `COMMUNITY_IDEAS_CHANNEL_ID` | bot | Channel for ideas with a vote button. |
| `COMMUNITY_EVENTS_CHANNEL_ID` | bot | Channel for quiz evenings and listening parties. |
| `COMMUNITY_BLOG_CHANNEL_ID` | bot | Channel for new articles of the blog (`docs/blog.md`). |
| `COMMUNITY_ROLES` | bot | `helper:<role id>,songs-gold:<role id>,solutions-gold:<role id>,tester:<role id>,translator:<role id>` |
| `COMMUNITY_TRIAL_DAYS` | website | `1` lets people exchange points before plans are sold (`PAYMENTS_ENABLED`). |
| `LAUNCH_AT` | website | Start of VectoBeat. From then on the first 100 servers can take a month of Pro in the Control Panel and get the achievement "There from the start". |
| `TEST_PHASE_ENDS` | website | End of the test on `/test`. Testers have Pro until then, or for 60 days without a date. |
| `OWNER_NOTE` | bot | Name of an occasion, e.g. `new-look`. Everybody who already owned a server with the bot gets one private message about it, one every 20 seconds. Take it out again afterwards. |
| `TRUSTPILOT_URL`, `TOPGG_URL`, `GRIDINSOFT_URL` | website | Links on `/reviews`. Only an address at that very service counts, without one the link stays hidden. They are plain links: no script and no picture of these services is loaded. |

The bot also needs `CONTROL_PANEL_API_ENABLED`, `CONTROL_PANEL_API_BASE_URL` and `CONTROL_PANEL_API_KEY`, and the Message Content Intent for answers from threads. On our server it needs the rights to send messages, create public threads, manage threads, add reactions and, for roles, `Manage Roles` with its own role above the ones it gives out.

## Website and bot

- The website never calls Discord. What has to happen there goes into `community_outbox`. The bot asks once a minute (`POST /api/bot/community`, action `poll`), does it and reports back with the ID of the message. An errand that fails comes again up to six times.
- The other way the bot sends answers, votes, choices and sums at once to the same address.
- Three questions of the website go to the status API of the bot: `home-member` (is this person on our server?), `people-songs` (ranking) and `my-favorites`.

## Answers from Discord

The first message in every thread says that answers also appear on the website, without a name, and has three buttons: with my name, without my name, not in the forum. Without a choice the answer is stored without name and Discord ID. Only the ID of the message is kept, so that a deletion or an edit on Discord also reaches the forum. Taking the consent back removes the name from earlier answers.

## Who may do what

| | Team (`forum` in `lib/team/roles.ts`) | Helper | Who wrote it |
| --- | --- | --- | --- |
| Mark the best answer | yes | yes | in the own thread |
| Release or remove texts (`/community/moderation`) | yes | yes | |
| Word list, reviews, ideas, evenings, helpers, state of a thread | yes | | |
| Delete a post | yes | | the own one |

A text waits for a check if it contains a word from the list or three people have reported it. Whoever wrote a removed text gets the reason as a private message.

## Achievements

`lib/community/achievements.ts` is the register. A new achievement is one entry: category (it decides the shape: record, patch, pin or ticket), picture, texts, steps and the name of the number that counts. New numbers are added in `achievement-store.ts`, for servers in `server_sums` of the bot. Pictures are in `components/community/motifs.tsx`.

- Music achievements only exist for people who have switched on `/privacy stats`. Switching it off deletes them and their points.
- Achievements of a server come from sums without people. The bot sends them at most every 30 minutes and only after music has played.
- `achievementNotice` per server: `private` (default; for a server achievement the owner gets the message), `channel`, `silent`.
- Points are bookings in `point_bookings`, the balance is their sum. Exchanged days are kept in `pro_days`, apart from subscriptions, and `getGuildSubscriptionTier` takes them into account. Reviews bring no points.
- Records that somebody has won can be chosen in the profile. `components/community/use-own-record.ts` gives the chosen one to the player.

## Cache

Public lists go through `lib/site-cache.ts` (`forum`, `ideas`, `reviews`, `community`, `profiles`), and every function that writes calls `changed(...)`. Own votes, texts waiting for a check, rankings of a server or among friends and the word search are always read fresh. The ranking over all servers is renewed every hour.
