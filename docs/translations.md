# Translations

Every text is written in English in the code. Volunteers translate it on the website, the team checks it, and accepted texts are used at once. Code: `frontend/lib/translations.ts`, `frontend/lib/community/translators.ts`, `bot/src/utils/i18n.py`, `bot/src/utils/command_names.py`. Migrations: `frontend/prisma/history/20261227150000_team_area`, `frontend/prisma/history/20261231130000_translators`.

## Where people translate

- `/translate`: whoever is signed in with Discord can send single suggestions. At the bottom one can sign up as a translator, with a language and a few words.
- `/control-panel/translate`: the own area of translators the team has taken in, and of the team. Open texts by part (website, Control Panel, bot, command names, mails) in the order of the pages, with the place and the texts around them, limits, progress, own suggestions with the answer of the team, and a preview of the website in the language.
- Team area, Translations: check suggestions one by one or many at once, accept, change and accept, decline with a reason. Also translators, drafts and languages.

## The way of a text

`waiting` (sent), `accepted` (used), `declined` (with a reason), `replaced` (a better one was accepted later), `draft` (from an import, nobody has checked it).

- Accepted texts lie over the language file: on the website within a minute, in the bot after the errand `translations`, also about a minute, at the latest after ten minutes. If a name or a text of a command is new, the bot registers its commands again.
- Taking one back brings the text of the file back.
- Under Languages everything accepted can be downloaded as a file for `frontend/lib/i18n/messages/<code>.json` and `bot/src/locales/<code>.json`. Put both into the code, so that the next version contains them.
- After an account is deleted, accepted texts stay without name and ID. Everything else is deleted, the sign-up as a translator too.
- A sign-up the team declined, or a translator the team removed, is deleted 90 days after that decision (`declinedTranslatorDays` in `lib/retention.ts`).

## Rules

`frontend/lib/translation-rules.ts` checks suggestions, corrections of the team and imports in the same way:

- Everything in curly brackets, every link and every tag stays exactly as in the original. New tags, character codes, links and `@everyone` are refused.
- Commands such as `` `/play` `` stay in English inside a sentence. The bot puts the translated name in, and makes it something to tap where Discord allows it.
- Descriptions and choices of commands: 100 characters. Names: 32 characters, small letters, digits, hyphen and underscore, and different from everything next to them.

## Names of commands

They have keys of their own in the language files of the bot: `/playlist save` is the last word of the command, `query:` an option (the same everywhere), `!search` a command that only exists as a chat message.

- Discord refuses all commands when one name is wrong. The bot leaves out names that break a rule or are there twice, and those stay English. If Discord still refuses, it registers all commands with English names.
- `/help`, hints, chat commands (`!spielen` and `!play`), the website and the Control Panel all use the same names. On the website: `frontend/lib/command-names.ts`, in the bot: `names_of()`.
- Discord only describes command links with English names. We write the translated one into them. Should that stop working, `TRANSLATED_LINKS = False` in `command_names.py` links the English name and writes the other one next to it.

## When a language goes online

As soon as 80 percent of the texts are accepted or stand in the files (`frontend/lib/i18n/share.ts`, `ONLINE_FROM` in the bot). Then the language appears in the language menu, in `/settings language` and in Discord. It stays online when new English texts are added later; what is missing is shown in English. Table: `online_languages`. Before that only translators of the language and the team can switch the website to it. The bot has no preview.

German and English are part of every page. All other languages come with one script, `/api/i18n/<code>`, which browsers keep until a text changes.

## Drafts

A file with prepared texts (English to translation, the same form as the download) becomes drafts with "Read in drafts". They appear nowhere and count for nothing until the team accepts them or somebody sends a better version. Texts that break a rule are left out, and the page says how many. The names of the commands and about 560 of the most used texts (menu, home page, prices, player, answers of the bot) are already in `frontend/lib/i18n/drafts`, in French, Spanish, Portuguese, Italian, Dutch, Polish and Turkish. Nobody who grew up with these languages has read them yet; the button "Take over prepared drafts" reads them in. More texts can be added to the same files.

## What translators get

Only translators that the team has taken in, for accepted texts in their languages that they have not accepted themselves:

- The badge "Many tongues" in four levels, with points (`lib/community/achievements.ts`).
- Days of Pro for a server they run: 7 from 50 texts on, 14 more from 200, 30 more from 500 and 39 more from 1500. That makes 90 days at most (`lib/community/translator-rules.ts`).
- The role `translator` on our Discord server, if `COMMUNITY_ROLES` contains `translator:<role id>`.
- Their name on `/translate`, only if they have agreed.

## After changing texts

```
cd bot && python -m src.utils.translation_checks template de   # adds new keys, then fill them in
python -m src.utils.translation_checks check                   # wrong placeholders, names and lengths
python -m src.utils.translation_checks sources                 # texts/bot.json and texts/commands.json for the website
cd ../frontend && npm run i18n -- sources        # texts/website-*.json
npm run i18n -- check
```

The running website has no source code to read, so these lists are files. Texts that only the team sees are left out.

## Another language

1. Add it to `LANGUAGES` in `frontend/lib/i18n/languages.ts` and to `TRANSLATION_LANGUAGES` in `frontend/lib/translations.ts`.
2. Create `bot/src/locales/<code>.json` with `@language`, and `npm run i18n -- add <code>` for the website.

People can start at once. Everything after that is the same as above.
