/** Accepted texts, for website and bot. */
import crypto from "crypto"
import { COMMAND_NAMES } from "../command-names"
import { community, type Db } from "../community/core"
import { CATALOGS } from "../i18n/catalogs"
import { isStandard, LANGUAGES, type UiLanguage } from "../i18n/languages"
import { layOver } from "../i18n/translate"
import { MORE_CATALOGS } from "../i18n/more-catalogs"
import { hashOf, indexOf, LISTS, type TextLists } from "../i18n/source-texts"
import { acceptedOf, type Deps } from "./common"
import { onlineLanguages } from "./shared"

export const online = { until: 0 }

// ------------------------------------------------------------------ on the pages and in the bot
type Pack = { until: number; texts: Record<string, string>; key: string }

const overlays = new Map<string, Pack>()

export const forgetOverlays = () => {
  overlays.clear()
  online.until = 0
}

const markOf = (value: unknown) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16)

/** Goes out with every page, so only what the website needs and what the file does not say yet. */
const newForWebsite = async (language: string, db: Db, texts: TextLists) => {
  const { byHash } = indexOf(texts)
  return Object.fromEntries(
    Object.entries(await acceptedOf(language, db)).filter(([text, words]) => {
      const entry = byHash.get(hashOf(text))
      if (entry?.kind === "name") return COMMAND_NAMES[language]?.[text] !== words
      return entry?.parts.includes("website") && (CATALOGS[language as UiLanguage] ?? MORE_CATALOGS[language as UiLanguage])?.[text] !== words
    }),
  )
}

const pack = async (language: string): Promise<Pack> => {
  const kept = overlays.get(language)
  if (kept && kept.until > Date.now()) return kept
  let texts = kept?.texts ?? {}
  try {
    texts = await newForWebsite(language, community(), LISTS)
    // These are not part of the pages, so the visitor gets the whole language in one file.
    if (!CATALOGS[language as UiLanguage]) texts = { ...Object.fromEntries(Object.entries(MORE_CATALOGS[language as UiLanguage] ?? {}).filter(([, words]) => words)), ...COMMAND_NAMES[language], ...texts }
  } catch {
    // Without the database the files are enough.
    texts = kept?.texts ?? (CATALOGS[language as UiLanguage] ? {} : (MORE_CATALOGS[language as UiLanguage] ?? {}))
  }
  const next = { until: Date.now() + 60_000, texts, key: markOf(texts) }
  overlays.set(language, next)
  return next
}

/** Accepted texts of a language. Asked for with every page, so one answer is kept for a minute. */
export const overlayFor = async (language: string, deps: Deps = {}): Promise<Record<string, string>> => {
  if (language === "en") return {}
  return deps.db ? newForWebsite(language, deps.db, deps.texts ?? LISTS) : (await pack(language)).texts
}

/** Everything a visitor needs for a language that is not part of the pages, with a mark that changes with it. */
export const languagePack = async (language: UiLanguage): Promise<{ texts: Record<string, string>; key: string }> => pack(language)

/** Has the texts of a language ready for `translate`. Call it before writing in the language of somebody, on a page or in a mail. */
export const loadLanguage = async (language: UiLanguage) => {
  if (language === "en") return
  const { texts, key } = await pack(language)
  // German also comes from UiLanguageProvider, which has no mark. Two different ones would open the book again each time.
  layOver(language, texts, isStandard(language) ? undefined : key)
}

/** Accepted texts of the bot, by language, and which languages are online. The bot sends the mark of what it has. */
export const overlaysForBot = async ({ db = community(), texts = LISTS, mark }: Deps & { mark?: unknown } = {}) => {
  const [rows, codes]: [Db[], UiLanguage[]] = await Promise.all([
    db.translationSuggestion.findMany({ where: { status: "accepted" }, orderBy: { reviewedAt: "asc" }, select: { language: true, source: true, text: true, reviewedAt: true } }),
    onlineLanguages({ db, texts }),
  ])
  const languages: Record<string, Record<string, string>> = {}
  for (const row of rows) if (Object.hasOwn(texts.bot, row.source)) (languages[row.language] ??= {})[row.source] = row.text
  const online = Object.fromEntries(codes.filter((code) => code !== "en").map((code) => [code, LANGUAGES[code].name]))
  const own = markOf([languages, online])
  return own === mark ? { unchanged: true } : { languages, online, mark: own }
}
