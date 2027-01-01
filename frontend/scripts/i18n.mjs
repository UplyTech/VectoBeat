/**
 * Collects every English interface text and keeps the language files complete.
 *
 *   npm run i18n -- extract           counts, writes nothing
 *   npm run i18n -- add fr            creates or completes lib/i18n/messages/fr.json
 *   npm run i18n -- check [--strict]  what is missing; --strict exits with 1 if anything is
 *   npm run i18n -- sources           writes lib/i18n/texts/website*.json, the lists behind /translate
 *
 * Collected are `<T>…</T>`, `tr("…")`, `translate("…", …)`, the `en` half of
 * every `{ en, de }` object and all keys of messages/de.json (texts that come
 * from data). Expressions inside a text become `{}`, as in lib/i18n/translate.ts.
 */
import path from "node:path"
import { fileURLToPath } from "node:url"
import { collectProject } from "./i18n/project.mjs"
import { addLanguage, checkLanguages } from "./i18n/languages.mjs"
import { writeSources, listSources, sourcesAreOld } from "./i18n/sources.mjs"

export { collect } from "./i18n/collect.mjs"
export { collectProject } from "./i18n/project.mjs"
export { addLanguage, checkLanguages } from "./i18n/languages.mjs"
export { listSources } from "./i18n/sources.mjs"

/** The same share as in lib/i18n/share.ts, seen from the other side. */
const NOT_ONLINE = 0.2

const USAGE = "Usage: npm run i18n -- extract | add <code> | check [--strict] | sources"

const run = ([command, ...rest]) => {
  if (command === "extract") {
    const entries = [...collectProject().values()]
    console.log(`${entries.length} texts`)
    console.log(`  ${entries.filter((entry) => entry.fromCode && entry.catalog).length} looked up in the language file (<T>, tr, translate)`)
    console.log(`  ${entries.filter((entry) => entry.fromCode && !entry.catalog).length} only as { en, de } in the code`)
    console.log(`  ${entries.filter((entry) => !entry.fromCode).length} only in messages/de.json (texts from data)`)
    return 0
  }
  if (command === "add" && /^[a-z]{2,3}$/.test(rest[0] ?? "") && rest[0] !== "en") {
    const { total, missing } = addLanguage(rest[0])
    console.log(`lib/i18n/messages/${rest[0]}.json: ${total} texts, ${missing} without translation`)
    return 0
  }
  if (command === "sources") {
    writeSources()
    const { catalog, inline } = listSources()
    console.log(`lib/i18n/texts/website-*.json: ${catalog.length + inline.length} texts`)
    return 0
  }
  if (command === "check") {
    if (sourcesAreOld()) console.log("The list for /translate is out of date: npm run i18n -- sources")
    const languages = checkLanguages()
    for (const { code, total, missing } of languages) {
      // Volunteers are still at work on it, see docs/translations.md.
      if (missing.length > total * NOT_ONLINE) {
        console.log(`${code}: ${total - missing.length} of ${total} translated, not online yet`)
        continue
      }
      console.log(`${code}: ${missing.length} of ${total} missing`)
      missing.slice(0, 20).forEach((text) => console.log(`  ${JSON.stringify(text)}`))
      if (missing.length > 20) console.log(`  … and ${missing.length - 20} more`)
    }
    return rest.includes("--strict") && languages.some(({ total, missing }) => missing.length > 0 && missing.length <= total * NOT_ONLINE) ? 1 : 0
  }
  console.error(USAGE)
  return 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = run(process.argv.slice(2))
