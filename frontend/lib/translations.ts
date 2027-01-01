/**
 * Translations by volunteers (docs/translations.md). They suggest on /translate or, once they
 * belong to the translators, in the Control Panel. The team accepts or declines. Accepted texts
 * lie over the language files at once and can be exported, so that the next version contains them.
 */
import { community, CommunityError, type Db } from "./community/core"
import { CATALOGS } from "./i18n/catalogs"
import { DRAFTS } from "./i18n/drafts"
import { offerLanguages, type UiLanguage } from "./i18n/languages"
import { MORE_CATALOGS } from "./i18n/more-catalogs"
import { fromFiles, hashOf, indexOf, LISTS, standsInCode, type Area, type Part, type TextLists } from "./i18n/source-texts"
import { audited, type TeamActor } from "./team/audit"
import { checkWords } from "./translation-rules"
import { languageOf, acceptedOf, nowIn, NAME_KEY, partOf, TRANSLATION_LANGUAGES, type Deps } from "./translations/common"
import { online } from "./translations/overlays"
import { onlineLanguages } from "./translations/shared"

export { TRANSLATION_LANGUAGES, TRANSLATION_CODES, languageOf } from "./translations/common"
export type { TranslationLanguage } from "./translations/common"
export { listTexts, progress } from "./translations/listing"
export type { TextFilter, TextRow, Progress } from "./translations/listing"
export { suggest, mySuggestions, withdrawSuggestion, nameMe, isNamed, helpers } from "./translations/suggesting"
export type { Suggestion, OwnSuggestion } from "./translations/suggesting"
export { waitingSuggestions, reviewSuggestion, reviewMany } from "./translations/reviewing"
export type { WaitingSuggestion } from "./translations/reviewing"
export { forgetOverlays, overlayFor, languagePack, loadLanguage, overlaysForBot } from "./translations/overlays"
export { onlineLanguages } from "./translations/shared"

export { hashOf, type Area, type Part, type TextLists }

/**
 * Takes over prepared texts from a file (English -> translation, as in the export). They are
 * marked as drafts: nobody has checked them, they appear nowhere and count for nothing until the
 * team accepts them or somebody sends a better one. What is already translated stays as it is.
 */
export const importDrafts = async (input: { actor: TeamActor; language: unknown; texts?: unknown; prepared?: boolean }, { db = community(), texts = LISTS }: Deps = {}) => {
  const language = languageOf(input.language)
  const given = input.prepared ? DRAFTS[language] : input.texts
  if (!given || typeof given !== "object" || Array.isArray(given)) throw new CommunityError("no_texts")
  const accepted = await acceptedOf(language, db)
  const now = nowIn(language, accepted, texts)
  const { byHash } = indexOf(texts)
  const rows: Db[] = []
  let known = 0
  let refused = 0
  for (const [source, words] of Object.entries(given)) {
    if (source === NAME_KEY || typeof words !== "string" || !words.trim()) continue
    const entry = byHash.get(hashOf(source))
    if (!entry || standsInCode(entry, language, texts) || now(source)) {
      known++
      continue
    }
    try {
      rows.push({ language, source, sourceHash: entry.hash, text: checkWords(entry, words, now), status: "draft", authorId: null })
    } catch (error) {
      if (!(error instanceof CommunityError)) throw error
      refused++
    }
  }
  await audited({ actor: input.actor, area: "translations", action: "import_translations", target: language, details: { count: rows.length } }, async () => {
    for (let start = 0; start < rows.length; start += 500) {
      const some = rows.slice(start, start + 500)
      await db.translationSuggestion.deleteMany({ where: { language, status: "draft", sourceHash: { in: some.map((row) => row.sourceHash) } } })
      await db.translationSuggestion.createMany({ data: some })
    }
  }, db as never)
  return { added: rows.length, known, refused }
}

/** Brings the list of lib/i18n/languages.ts up to date, at most once a minute. */
export const refreshOnline = async () => {
  if (online.until > Date.now()) return
  online.until = Date.now() + 60_000
  try {
    offerLanguages(await onlineLanguages())
  } catch {
    // Without the database the last list counts.
  }
}

/** The language file with everything accepted, ready for lib/i18n/messages or bot/src/locales. */
export const exportTranslations = async (languageValue: unknown, partValue: unknown, { db = community(), texts = LISTS }: Deps = {}): Promise<Record<string, string>> => {
  const language = languageOf(languageValue)
  const accepted = await acceptedOf(language, db)
  const wordsFor = (text: string) => accepted[text] ?? fromFiles(text, language, texts) ?? ""
  if (partOf(partValue) === "bot") return { [NAME_KEY]: TRANSLATION_LANGUAGES[language], ...Object.fromEntries(Object.keys(texts.bot).map((text) => [text, wordsFor(text)])) }
  const { catalog, inline } = texts.website
  // Same order as in scripts/i18n.mjs, so that the difference on GitHub stays small.
  const keys = [...new Set([...catalog, ...(language === "de" ? [] : inline), ...Object.keys((CATALOGS[language as UiLanguage] ?? MORE_CATALOGS[language as UiLanguage]) ?? {})])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  return Object.fromEntries(keys.map((text) => [text, wordsFor(text)]))
}
