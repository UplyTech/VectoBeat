# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Breaking

- **The licence of the code is now the Elastic License 2.0**, no longer the Apache License 2.0. Everybody may still read, change and share the code and run it for themselves. Public operation needs a licence from UplyTech, and whoever earns money with it passes on 25 % of that revenue. Versions up to 2.3.4 stay under the Apache License 2.0.
- A copy with a public address needs `VECTOBEAT_LICENSE_KEY` and `LICENSE_PUBLIC_KEYS` in `.env`. `scripts/validate_env.py` says so before a deploy. Without them it goes into local mode.

### Added

- **Licence for public operation** (`docs/licence.md`, `LICENSING.md`). Without one, a copy runs in local mode: the bot plays on one Discord server and the website answers only on the own computer and in the own network. The client comes from UplyTech/LicenseClient and lies finished in `bot/vendor` and `frontend/vendor`. A licence is bound to the bot and the address, is stored encrypted, and an outage of the licence server stops nobody who has one. New: `VECTOBEAT_LICENSE_KEY`, `LICENSE_API_URL`, `LICENSE_PUBLIC_KEYS`, the page `/licence` to ask for one, and its state in the team area.
- For people who take part: forms for issues, `GOVERNANCE.md`, `CITATION.cff`, `.editorconfig`, and `docker-compose.dev.yml` with MySQL, Redis and Lavalink for the own computer.
- Checks for the size of files, for links between the documents and for their spelling (`scripts/check_file_sizes.py`, `scripts/check_links.py`).
- The product film on the home page, in English and German.
- Account: a switch for less motion. The blog and the privacy policy already spoke of it, but it was missing.
- A new version every Monday by itself, if something has changed since the last one. Every change on `main` goes online once the tests have passed, after a backup of the database and a rehearsal of the migration with it.
- First drafts of the most used texts in French, Spanish, Portuguese, Italian, Dutch, Polish and Turkish. Portuguese is new. They count only after the team has checked them.
- Every message of the bot uses Components V2, in the orange of the brand. A test reads the code and refuses classic embeds.
- Tests in a real browser (`e2e/`): sign-in, choosing a server, what is locked without a plan, ordering with a test key of Stripe, WCAG 2.2 AA with axe on every kind of page and every part of the Control Panel, and loading speed.
- A load test without further tools (`load/`), every night against a fresh copy, with a report to look at. It refuses the real website.
- Each language has its own address (`?lang=de`), named in the page and in the sitemap, so that search engines find all of them. `/llms.txt`, breadcrumbs, structured data for articles and questions.
- Links to Trustpilot, top.gg and Gridinsoft (`GRIDINSOFT_URL`) only appear with an address at that very service. They are plain links, nothing of these services is loaded.
- README for listeners, beginners, decision makers, operators, developers and people with a screen reader, also in German (`README.de.md`). Texts and forms for GitHub Discussions (`docs/launch/discussions.md`).
- `scripts/release.py` writes a version into all files and takes the notes of a release from this changelog. The release stops if tag, files and changelog do not fit together (`docs/releasing.md`).
- OpenSSF Scorecard point by point and prepared answers for the Best Practices badge (`docs/security/openssf.md`). State of accessibility and a template for the statement (`docs/accessibility.md`).
- `REDIS_USERNAME` for website and bot, for a Redis whose user `default` is switched off.
- Playlists, schedule, rules and options of servers have a second copy in the database (`bot_records`). If a shared Redis throws them away, the bot fetches them again.
- CI builds the database from the migrations on MySQL and MariaDB, compares it with the schema, and starts the finished website with a database and a limited Redis user. New checks: OSV-Scanner, Semgrep, Trivy with a list of parts for both images, ZAP and screenshots by hand.
- Released images are also signed without a stored key, with provenance and list of parts attached (`cosign`).
- Pages put themselves together while scrolling: headings word by word, pictures from pieces, and on the start page a record player out of its parts. Whoever wants less motion gets still pages.
- First posts of the team for forum and ideas, in both languages, put online with one button in the team area.
- The team area can really restart bot and website.
- UplyTech can give plans without an end and end bought plans. Stripe comes first, and the buyer gets a mail.
- Slash commands have names in every language, German first: `/spielen`, `/warteschlange`, `/playlist speichern`, with their options and groups. `/help`, hints, the website and the Control Panel show the name in the language of the reader, and commands in messages can be tapped. Chat commands understand both, `!play` and `!spielen`. A name that Discord would refuse stays English.
- Translators: sign up on `/translate`, an own area in the Control Panel with all open texts by part, their place, limits, progress and answers of the team. The team takes people in, checks many suggestions at once, declines with a reason and reads in drafts. Accepted texts are used on the website and in the bot within a minute. A new language goes online by itself with 80 percent, before that translators see a preview. For it there is a badge with points, a role and up to 90 days of Pro (`docs/translations.md`). French, Spanish, Polish, Turkish, Dutch and Italian are prepared.
- Settings in the team area (`docs/settings.md`): mail, payments, Discord, community, music, messages, connections, Sentry, GitHub, UplyTech and operation are changed in the Control Panel and stored encrypted in the database. Changes are prepared first and count after "Apply". With test buttons per area, history with taking back, an encrypted backup and a message to the team about each change. Only owner and operations get in, with a 2FA code that counts for ten minutes. Passwords cannot be seen again after saving.
- `YOUTUBE_ENABLED`: a switch for music from YouTube, off by default. While it is off the bot searches on SoundCloud, looks up songs from existing queues and playlists there, and says why a link does not work.
- Connection to the UplyTech API, off by default (`UPLYTECH_*`, `docs/uplytech-api.md`): licences from there count on servers that have no plan here, UplyTech gets an interface of its own with a log (`/api/central/v1`, `docs/central-api.openapi.json`), people can connect their UplyTech account, and the team area shows how it is going. VectoBeat keeps its own backend and its own data come first.
- Blog: prepared articles in German and English (`frontend/content/blog`) come out by themselves every two days, from the moment the first one is published in the team area. There the order, the time and the texts can be changed, and the plan can be paused. New articles appear on our Discord server (`COMMUNITY_BLOG_CHANNEL_ID`), in the feed `/blog/feed.xml`, as a hint in the Control Panel and once a week in the newsletter, instead of one mail per article (`docs/blog.md`).
- Rules in the Control Panel that read like a sentence: when somebody joins, the queue is empty, it is a certain time or a game starts, then a greeting, a playlist, a mood or less volume.
- `/greeting`: up to five seconds of an own song when joining the voice channel, on servers that have switched it on. `/privacy games`: may the bot react to games (`BOT_PRESENCES`, off by default).
- Further bots for further voice channels of a server, steered by VectoBeat (`EXTRA_BOT_TOKENS`, `docs/extra_bots.md`).
- Connections: Last.fm, ListenBrainz, Twitch chat, an overlay for OBS, and examples for Home Assistant and Stream Deck (`docs/connections.md`).
- Push messages on the phone, per device and only on request (`PUSH_VAPID_*`), and a web app for the home screen.
- "Moving in" in the Control Panel: playlists by link and settings from what people were used to with their old bot.
- Player message with a large cover, moving progress, the next three songs and who asked for the song. Buttons for pause, skip, stop, volume, queue, lyrics and favorites, also after a restart. One message that updates itself, one per song, or only on request (`playerMessage`).
- Music channel: `/musicchannel create`, `set` and `off`. Writing the name of a song there is enough.
- `/help`, the command page of the website and the one in the Control Panel read their list from the running bot. New, renamed or removed commands are right everywhere by themselves. `/help` shows what you can use on this server, its commands can be tapped, and it suggests commands by meaning while you type.
- Forum: best answers on top and in the help search, a report button, a word list that holds texts back for a check, four short rules before the first post, and helpers with a few rights. Members of our Discord server write. New questions appear there as threads, and answers from the threads come back (`COMMUNITY_*`).
- `/ideas`: suggest something, one vote per person, also with a button on Discord, a visible state with a reason, and a message when it is done.
- Achievements as records, patches, pins and tickets, for people and servers, with points, special records and roles. The bot tells people about them (`achievementNotice`).
- Profiles with cover, colour, record shelf and sections in the own order. They are hidden until the person shows them; the website asks once.
- Rankings per server, among friends and, with consent, over all servers.
- Reviews by signed-in people, playlist of the week, quiz evenings, listening parties on many servers at once, and the server of the month.
- Mails about answers and finished ideas, only for people who switch them on.
- `/mood`, `/radio`, `/playfile`, `/karaoke` and `/quiz`.
- `/favorites` and a heart below each song: up to 500 songs per person, on every server. `/privacy stats delete` removes them too.
- Three tones for the bot: casual, matter-of-fact or with a skull (`botTone`).
- Summary at the end of an evening with a button "Save as playlist" (`eveningSummary`).
- The song as status of the voice channel (`channelStatus`), off by default.
- People take turns in the queue (`takeTurns`), a block list (`blockedSongs`), a switch for songs marked as explicit (`blockExplicit`) and a streamer mode with free music only (`streamerMode`).
- A private message with the link to the setup for whoever adds the bot.
- `/voteskip`: listeners vote to skip the current song, by command or with the button "Skip too". More than half of the listeners are needed, DJs and admins skip at once. Free on every plan.
- `/welcome`: after adding the bot, five short questions set up the server: usual voice channel, who may skip, volume, first music and what happens after the last song.
- Commands as a chat message: `!play`, `!skip`, `!np` and 21 more, or `@VectoBeat play`. They follow the same DJ roles and plan limits as the slash commands. `!search` lists songs to pick from, `!lyrics` shows the lyrics. An own prefix comes with the Starter plan, `prefixEnabled` switches them off for a server.
- `BOT_MESSAGE_CONTENT`: without the Message Content Intent the bot starts anyway and only slash commands work.
- Setting "Who may skip": everyone, by vote or only the DJ roles. Without a choice nothing changes.
- Playlists in the Control Panel: take over whole lists from a link, edit them together, share them with other servers by code and make one from an evening. Every change can be undone.
- Schedule as a week with time zone per server, reminders in a text channel, a quieter night and joining server events.
- Statistics per week, month, year and since the beginning, and a recap in pictures every month and for the year. The bot can announce it on the first (off by default).
- `/privacy stats on|off|show|delete`: personal statistics are off, everyone decides for themselves. See `docs/statistics_and_privacy.md`.

### Changed

- No code file has more than 150 lines any more. Large pages, services and tests are put together from parts with a name of their own, and nothing about how they work has changed.
- TypeScript 6, ioredis 6, Nodemailer 11, the Stripe API version that belongs to the package, Lavalink 4.3.0 in the guide, and all other packages and tools in their newest version. TypeScript 7 and Prisma 8 have to wait: the tools we build on do not work with them yet.
- Functions and blog have a search. The functions page jumps to each chapter.
- Phones: the links at the end of a page fold by topic, plans stand side by side, functions and guide are compact lists, words in the glossary and older versions in the changelog open on demand. Nothing is wider than the page any more.
- Control Panel: music comes first in the overview, notes after it. The bar on phones names the server. The month of Pro for the first hundred servers is only offered to servers without Pro.
- The status page shows times in the clock of the reader.
- Addresses in the newsletter list without a confirmation are deleted with the move to the new database steps.
- Drawn covers, initials and charts share one family of orange and violet (`frontend/lib/tints.ts`). The 3D scenes and all pictures of the product are made anew in these colours.
- Declined translators, and those the team removed, are deleted 90 days after the decision. The privacy policy names the sign-up as a translator.
- Account, orders, second step and Control Panel tell search engines to stay out. Legal pages are no longer blocked in `robots.txt`, so that their "noindex" is seen.
- The container no longer runs `prisma db push`. It applies reviewed migrations at its start and moves a database from before by itself, without losing data. Make a backup before the first start with this version (`docs/operations.md`).
- All Redis keys lie below `vectobeat:`. The bot renames the old ones at its first start.
- Prisma 7, Stripe 23 (same version of their interface as before), otplib 13, marked 18, lucide 1, Node 26, Python 3.14. The bot has a lockfile with checksums (`scripts/lock_bot.sh`).
- New spare codes for the two-factor sign-in are asked for in the page, no longer with a window of the browser.
- Secrets of the two-factor sign-in are sealed with the present key at every start, not only when somebody signs in. The website says at its start if a main key has fewer than 32 characters.
- The song history names who added a song for 24 hours. After that the ID is deleted, unless that person has switched on their statistics.
- Song covers in the Control Panel come from our own server (`/cover`). Before, the browser asked YouTube or SoundCloud directly.
- Privacy policy: names the shared administration by UplyTech, which is off by default. Register of processing and list of recipients in `docs/security/privacy-controls.md`.
- `/profile set-mastering` is called "Clearer sound", because that is what it does.
- Roadmap: only what is really being worked on, planned or there.
- Calmer look: violet grounds, orange only for what matters. No cream, red or green areas any more.
- Rules come with Starter, further bots with Pro. On Free existing rules stay stored and rest.
- The plan of a server counts for everybody who manages it, not only for whoever pays.
- Tickets with a paid plan really stand in front. The switch "Answered first" is gone, because it is no longer needed.
- Picture, link and domain of your own are shown from Pro on, as the interface always demanded.
- Most of the `.env` is taken over into the Control Panel once, at the first start, and ignored from then on. `.env.example` shows what still belongs there. `CONTROL_PANEL_API_KEY` needs at least 16 characters of its own, otherwise the bot does not start. With central access for UplyTech, `UPLYTECH_JWKS_URL` has to be set.
- Writing in the forum no longer needs the Pro plan. Reviews are kept in a table of their own; ones sent as a contact message before stay in the contacts.
- The bot pauses in an empty voice channel and leaves after five minutes (`leaveAfterMinutes`), also when no music plays. From the Starter plan it can stay around the clock (`stayConnected`). Before, it always stayed.
- Small errors such as "Nothing is playing right now" are one sentence for everybody and go away after 10 seconds. Before, only the user saw them.
- `/help` starts with five buttons, a list of topics, a search in plain words and a link to the guide.
- The share of votes for skipping can be changed (`voteSkipPercent`).
- Four plans instead of six: Free (€0), Starter (€6.99), Pro (€14.99) and Enterprise on request. Pro now includes full automation, predictive analytics and audit exports from the former Growth plan; Enterprise includes everything from the former Scale plan. Stored `growth` subscriptions count as Pro, `scale` as Enterprise; Stripe subscriptions and stored rows are not changed.
- Enterprise has no Stripe price and no checkout any more. `STRIPE_PRICE_GROWTH_*`, `STRIPE_PRICE_SCALE_*` and `STRIPE_PRICE_ENTERPRISE_*` are gone.
- All workflows run on machines of GitHub, because this repository is public. Runners of our own are only for private ones.
- Releases are built from a `v*` tag, the images are pushed to GHCR and their digests are signed together with `SHA256SUMS` and an in-toto SLSA provenance statement (`release-signing.pub`).
- Every change on `main` goes online once CI has passed there: GitHub's machine builds the images, reaches the Docker on the server over SSH with a key that opens no shell, makes a backup, rehearses the migration and goes back to the version before if the new one does not start. The settings come from the environment secret `VECTOBEAT_ENV`. The root-password deploy and `deploy.sh` are gone.
- `docker-compose.yml` uses the host networks `proxy` and `db`, the entry point `websecure` and the certificate resolver `le`; bot data lives in a named volume.
- Container base images: `node:22-alpine` for the control panel, `python:3.12-alpine3.22` for the bot.
- Bot dependency minimums raised (discord.py 2.7.1, aiohttp 3.14.3, aiofiles 25.1.0, PyYAML 6.0.3, redis 8.1.0).
- Control panel dependencies updated to close the open Dependabot advisories that have a compatible fix.

### Fixed

- Three buttons in account and Control Panel had another name for screen readers and voice control than the one that stands on them.
- Security: a sign-in with Discord only counts in the browser that has started it, also when the bot is added. Sessions end after seven days, and the rights on servers come fresh from Discord every five minutes.
- Security: links into the own network never reach the music server, whether they come from `/play`, a playlist or the website.
- Security: `GET /status` of the bot without a key shows numbers only, no servers and no songs. `GET /health` is new for the check of the container, which failed before as soon as the status was closed.
- Security: files in support tickets are checked on the server too (kind, 10 MB, five at once), and whoever has left the Discord server is out of its team in the Control Panel.
- A payment that did not work no longer ends a plan at once. It goes on while Stripe tries again, as § 15 of the terms says. A server cannot get a second plan next to a running one, and the state always comes from Stripe itself.
- Pictures of the blog that were uploaded while the website is running are shown, and stay after an update (volume `website-uploads`).
- A message from a form that could not be stored is no longer reported as sent, and an answer in the support area is not lost when sending fails.
- Administrators can use `/compliance` and the Concierge even if a list of the team is set up. Titles of songs cannot ring a server or bring links of their own, and `/nowplaying` names who asked for the song.
- Discord's signature on `/api/discord/interactions` is accepted.
- The data export also holds cancellations, notices about plans, the newsletter and moderation entries.
- While the bot restarts, servers no longer look as if it was missing there. The last answer counts for a day.
- On phones the playlists and the commands in the Control Panel were a little wider than the screen.
- The English name next to a German command is really the English one.
- White label counted as switched on when it was stored as the word "false", so the bot left out its name on such servers.
- Servers without a colour of their own got pink messages. Now they are orange.
- Profiles had the title and description of the start page, and hidden ones did not tell search engines to stay out.
- Pages without own details named the start page as their address.
- The pictures of link previews were closed to crawlers that follow `robots.txt`.
- Voice control could not find copy buttons, votes, listeners and entries of the schedule by their words. Small print on plan cards and coming lyrics had too little contrast.
- Long texts were refused by the database: blog comments, newsletters, requests and command descriptions over 191 characters, and sign-ins and page views from browsers with a long name.
- Supporting us without an e-mail address could fail at Stripe. No customer is created there any more for people who are not signed in, and what Stripe answers to an error is no longer shown.
- Links for inviting the bot and signing in could point to `localhost`, because the public address was missing when the image was built.
- The container fetched whatever version of Prisma was newest at its start.
- The Content-Security-Policy and the addresses after signing in named a host of the bot that does not exist.
- After signing in, nobody can be sent to the bare address of the server any more. Further addresses belong into `ALLOWED_REDIRECT_ORIGINS`.
- The end of a paid period was stored wrongly with the current version of the Stripe interface.
- `/play` with the link of a playlist adds every song and not only the first one.
- Saved playlists and the listening history for autoplay can be loaded again. Before, every stored song was rejected.
- Music started in the Control Panel uses the volume of the server, and the bot finds the voice channel with people in it.
- A volume set for a server is no longer overridden by the shared default.
- With two-factor sign-in, people reach the page they wanted after entering the code.
- `/profile set-volume` works again. Before, it always failed.
- `/timeshift` jumps to the given position instead of the beginning.
- `/membership checkout`, `/playlist sync` and `/timeshift` stop after an error message instead of carrying on.
- `/skip`, `/voteskip` and the skip button of the Control Panel go to the next song when the current one is on repeat. Repeat stays on for the new song.
- `/play` says why it can't start, for example "Join a voice channel first", instead of failing.
- `/replay` appears in the DJ log.
- Unexpected errors in slash commands are logged, and the user gets a short private message. Before, there was no answer at all.
- `/success` commands work for Enterprise servers. Before, only the exact plan id `scale` was accepted.
- The bot image now contains `plan-capabilities.json`, and the bot finds it there. Before, every server fell back to the free plan inside the container.
- Copyright notice: `NOTICE` and the footer read "UplyTech", the footer year range is computed at runtime.

### Removed

- Everything nothing used any more: 24 functions, two scripts, old pictures and the old trailer, and guides about parts that do not exist. The guides for architecture, development and metrics are written anew.
- The setting for a webhook about new sign-ins. Nothing ever sent to it.
- Vercel Analytics and Speed Insights, which never ran on our own server, and an unused module for yt-dlp.
- GitHub-hosted workflows `build.yml`, `test.yml`, `codeql.yml`, `release-drafter.yml` and the composite actions under `.github/actions/`. Their checks live in `ci.yml` and `security.yml`; CodeQL needs GitHub Advanced Security on a private repository, Release Drafter runs on pull-request events.

## [2.3.4]

Control panel and bot as of the import into the UplyTech organisation.
