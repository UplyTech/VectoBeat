# Translations by volunteers

`/translate` shows one English sentence after the other. Whoever is signed in with Discord writes a suggestion, the team accepts or declines it under Translations. Code: `frontend/lib/translations.ts`, table `translation_suggestions`.

- The list of sentences is in `frontend/lib/i18n/texts`. The running website has no source code to read, so after changing texts run `npm run i18n -- sources` in `frontend` and `python -m src.utils.i18n sources` in `bot`. `npm run i18n -- check` says when the list of the website is old. Texts that only the team sees are left out.
- Everything in curly brackets has to come back unchanged, otherwise the suggestion is refused. Descriptions of commands may have 100 characters.
- Accepted texts lie over the language file at once, on the website within a minute, in the bot within an hour. This only works for languages that exist already (`lib/i18n/languages.ts`, `bot/src/locales`). Taking one back brings the text of the file back.
- Under Translations each language can be downloaded as a file, for the website and for the bot.

## Adding a new language

1. Download both files and put them at `frontend/lib/i18n/messages/<code>.json` and `bot/src/locales/<code>.json`.
2. `npm run i18n -- add <code>` completes the file of the website and registers it, then add the line in `lib/i18n/languages.ts`.
3. `npm run i18n -- check` and `python -m src.utils.i18n check`.

Which languages are offered is in `TRANSLATION_LANGUAGES`. Names appear on the list of helpers only with consent. After an account is deleted, accepted texts stay without name and ID, all others are deleted.
