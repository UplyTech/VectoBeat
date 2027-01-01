/** What all parts of the translations use. */
import { CommunityError, type Db } from "../community/core"
import { AREAS, fromFiles, standsInCode, type Area, type Entry, type Part, type TextLists } from "../i18n/source-texts"

/** Languages that can be translated into, most of them not online yet. */
export const TRANSLATION_LANGUAGES = { fr: "Français", es: "Español", it: "Italiano", nl: "Nederlands", pl: "Polski", pt: "Português", tr: "Türkçe", de: "Deutsch" } as const

export type TranslationLanguage = keyof typeof TRANSLATION_LANGUAGES
export const TRANSLATION_CODES = Object.keys(TRANSLATION_LANGUAGES) as TranslationLanguage[]

export type Deps = { db?: Db; texts?: TextLists }

export const PAGE = 20

/** So many can be decided at once. */
export const AT_ONCE = 100

export const NAME_KEY = "@language"

export const languageOf = (value: unknown): TranslationLanguage => {
  if (typeof value !== "string" || !Object.hasOwn(TRANSLATION_LANGUAGES, value)) throw new CommunityError("unknown_language")
  return value as TranslationLanguage
}

export const partOf = (value: unknown): Part | null => (value === "website" || value === "bot" ? value : null)
export const areaOf = (value: unknown): Area | null => (AREAS as readonly unknown[]).includes(value) ? (value as Area) : null
export const pageOf = (value: unknown) => Math.max(0, Math.min(1000, Math.floor(Number(value)) || 0))

export const acceptedOf = async (language: string, db: Db): Promise<Record<string, string>> => {
  const rows: Db[] = await db.translationSuggestion.findMany({ where: { language, status: "accepted" }, orderBy: { reviewedAt: "asc" }, select: { source: true, text: true, reviewedAt: true } })
  return Object.fromEntries(rows.map((row) => [row.source, row.text]))
}

/** The text of a language as it is used now, for the check of names that must not appear twice. */
export const nowIn = (language: string, accepted: Record<string, string>, texts: TextLists) => (key: string) => accepted[key] ?? fromFiles(key, language, texts)

export const isDone = (entry: Entry, language: string, accepted: { has: (_text: string) => boolean }, texts: TextLists) => accepted.has(entry.text) || Boolean(fromFiles(entry.text, language, texts)) || standsInCode(entry, language, texts)
