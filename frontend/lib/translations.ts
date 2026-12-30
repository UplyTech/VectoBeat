/**
 * Translations by volunteers (docs/translations.md). They suggest on /translate,
 * the team accepts or declines. Accepted texts lie over the language files at
 * once and can be exported, so that the next version contains them.
 */
import crypto from "crypto"
import { clean, community, CommunityError, isDuplicate, type Db } from "./community/core"
import { CATALOGS } from "./i18n/catalogs"
import type { UiLanguage } from "./i18n/languages"
import botTexts from "./i18n/texts/bot.json"
import websiteTexts from "./i18n/texts/website.json"
import { audited, type TeamActor } from "./team/audit"

/** Languages that can be translated into. One that is not on the website yet collects here until its file is added. */
export const TRANSLATION_LANGUAGES = { fr: "Français", es: "Español", it: "Italiano", nl: "Nederlands", pl: "Polski", pt: "Português", tr: "Türkçe", de: "Deutsch" } as const
export type TranslationLanguage = keyof typeof TRANSLATION_LANGUAGES
export type Part = "website" | "bot"

type BotTexts = Record<string, { de: string; command?: boolean }>
export type TextLists = { website: { catalog: string[]; inline: string[] }; bot: BotTexts }
type Deps = { db?: Db; texts?: TextLists }

const LISTS: TextLists = { website: websiteTexts, bot: botTexts as BotTexts }
const PAGE = 20
/** Discord cuts nothing, it refuses all commands when one description is longer. */
const COMMAND_LIMIT = 100
const NAME_KEY = "@language"

export const hashOf = (text: string) => crypto.createHash("sha256").update(text).digest("hex")

const languageOf = (value: unknown): TranslationLanguage => {
  if (typeof value !== "string" || !Object.hasOwn(TRANSLATION_LANGUAGES, value)) throw new CommunityError("unknown_language")
  return value as TranslationLanguage
}
const partOf = (value: unknown): Part | null => (value === "website" || value === "bot" ? value : null)

type Entry = { text: string; hash: string; parts: Part[]; command: boolean }
const known = new WeakMap<TextLists, { list: Entry[]; byHash: Map<string, Entry>; inline: Set<string> }>()

/**
 * Every text once, whole sentences before fragments. Within those the order is mixed
 * but always the same, so that nobody has to work through forty variants of one word.
 */
const indexOf = (lists: TextLists) => {
  const open = known.get(lists)
  if (open) return open
  const byHash = new Map<string, Entry>()
  const add = (text: string, part: Part, command = false) => {
    const hash = hashOf(text)
    const entry = byHash.get(hash) ?? { text, hash, parts: [], command: false }
    if (!entry.parts.includes(part)) entry.parts.push(part)
    entry.command ||= command
    byHash.set(hash, entry)
  }
  for (const text of [...lists.website.catalog, ...lists.website.inline]) add(text, "website")
  for (const [text, { command }] of Object.entries(lists.bot)) add(text, "bot", command)
  const rank = (entry: Entry) => (/^\p{Lu}.*\s/u.test(entry.text) ? 0 : 1)
  const list = [...byHash.values()].sort((a, b) => rank(a) - rank(b) || (a.hash < b.hash ? -1 : 1))
  const index = { list, byHash, inline: new Set(lists.website.inline) }
  known.set(lists, index)
  return index
}

/** What the files say for a text. German that stands in the code is not known here, but it is there. */
const fromFiles = (text: string, language: TranslationLanguage, lists: TextLists) =>
  CATALOGS[language as UiLanguage]?.[text] || (language === "de" ? lists.bot[text]?.de : "") || null
const standsInCode = (entry: Entry, language: TranslationLanguage, lists: TextLists) => language === "de" && indexOf(lists).inline.has(entry.text) && !fromFiles(entry.text, "de", lists)

const acceptedOf = async (language: string, db: Db): Promise<Record<string, string>> => {
  const rows: Db[] = await db.translationSuggestion.findMany({ where: { language, status: "accepted" }, orderBy: { reviewedAt: "asc" }, select: { source: true, text: true, reviewedAt: true } })
  return Object.fromEntries(rows.map((row) => [row.source, row.text]))
}

export type TextFilter = { language: unknown; part?: unknown; state?: string | null; q?: string | null; page?: number }

/** Sentences to translate. "open" leaves out what is translated and what this person has already suggested. */
export const listTexts = async (filter: TextFilter, me: string | null, { db = community(), texts = LISTS }: Deps = {}) => {
  const language = languageOf(filter.language)
  const part = partOf(filter.part)
  const q = clean(filter.q, 100).toLowerCase()
  const [accepted, own]: [Record<string, string>, Db[]] = await Promise.all([
    acceptedOf(language, db),
    me ? db.translationSuggestion.findMany({ where: { language, authorId: me }, select: { sourceHash: true, text: true, status: true } }) : [],
  ])
  const mine = new Map(own.map((row) => [row.sourceHash as string, { words: row.text as string, status: row.status as string }]))
  const found = indexOf(texts).list.flatMap((entry) => {
    if ((part && !entry.parts.includes(part)) || standsInCode(entry, language, texts)) return []
    const now = accepted[entry.text] ?? fromFiles(entry.text, language, texts)
    const done = Boolean(now) || mine.get(entry.hash)?.status === "waiting"
    if (filter.state !== "all" && done) return []
    if (q && !entry.text.toLowerCase().includes(q) && !now?.toLowerCase().includes(q)) return []
    return [{ hash: entry.hash, text: entry.text, parts: entry.parts, short: entry.command, now, mine: mine.get(entry.hash) ?? null }]
  })
  const pages = Math.max(1, Math.ceil(found.length / PAGE))
  const page = Math.max(0, Math.min(pages - 1, Math.floor(filter.page ?? 0) || 0))
  return { texts: found.slice(page * PAGE, (page + 1) * PAGE), total: found.length, page, pages }
}
export type TextRow = Awaited<ReturnType<typeof listTexts>>["texts"][number]

/** How far each language is. */
export const progress = async ({ db = community(), texts = LISTS }: Deps = {}) => {
  const rows: Db[] = await db.translationSuggestion.findMany({ where: { status: { in: ["accepted", "waiting"] } }, select: { language: true, source: true, status: true } })
  const { list } = indexOf(texts)
  return (Object.keys(TRANSLATION_LANGUAGES) as TranslationLanguage[]).map((code) => {
    const own = rows.filter((row) => row.language === code)
    const accepted = new Set(own.filter((row) => row.status === "accepted").map((row) => row.source))
    return {
      code,
      name: TRANSLATION_LANGUAGES[code],
      done: list.filter((entry) => accepted.has(entry.text) || fromFiles(entry.text, code, texts) || standsInCode(entry, code, texts)).length,
      total: list.length,
      waiting: own.filter((row) => row.status === "waiting").length,
    }
  })
}
export type Progress = Awaited<ReturnType<typeof progress>>[number]

/** `{}` on the website, `{name}` in the bot. Anything else in braces would be run by Python's format(). */
const holes = (text: string) => (text.match(/\{[^{}]*\}/g) ?? []).sort().join()
const hasStrayBrace = (text: string) => /[{}]/.test(text.replace(/\{[^{}]*\}/g, ""))

const checkWords = (entry: Entry, value: unknown) => {
  const words = clean(value, 5000)
  if (!words) throw new CommunityError("empty")
  if (holes(words) !== holes(entry.text) || (hasStrayBrace(words) && !hasStrayBrace(entry.text))) throw new CommunityError("placeholders")
  if (words.length > (entry.command ? COMMAND_LIMIT : entry.text.length * 3 + 200)) throw new CommunityError("too_long")
  return words
}

export type Suggestion = { discordId: string; name?: string | null; named: boolean; language: unknown; hash: unknown; words: unknown }
const publicName = (input: { name?: string | null; named: boolean }) => (input.named ? clean(input.name, 60) || null : null)

export const suggest = async (input: Suggestion, { db = community(), texts = LISTS }: Deps = {}) => {
  const language = languageOf(input.language)
  const entry = indexOf(texts).byHash.get(String(input.hash))
  if (!entry || standsInCode(entry, language, texts)) throw new CommunityError("text_gone", 404)
  const words = checkWords(entry, input.words)
  const where = { language, sourceHash: entry.hash, authorId: input.discordId }
  const before: Db | null = await db.translationSuggestion.findFirst({ where })
  if (before?.status === "accepted") throw new CommunityError("already_accepted", 409)
  const data = { text: words, status: "waiting", reviewedBy: null, reviewedAt: null }
  if (before) await db.translationSuggestion.update({ where: { id: before.id }, data })
  else {
    if ((await db.translationSuggestion.count({ where: { authorId: input.discordId, status: "waiting" } })) >= 500) throw new CommunityError("enough_waiting", 409)
    try {
      await db.translationSuggestion.create({ data: { ...where, ...data, source: entry.text } })
    } catch (error) {
      // Sent twice at the same moment.
      if (!isDuplicate(error)) throw error
    }
  }
  await nameMe(input, { db })
}

/** On the list of helpers, or off it again. Counts for everything the person has written. */
export const nameMe = async (input: { discordId: string; name?: string | null; named: boolean }, { db = community() }: Deps = {}) => {
  await db.translationSuggestion.updateMany({ where: { authorId: input.discordId }, data: { authorName: publicName(input) } })
}

export const isNamed = async (discordId: string, { db = community() }: Deps = {}) => Boolean(await db.translationSuggestion.findFirst({ where: { authorId: discordId, NOT: { authorName: null } } }))

/** Everybody who agreed to be named and had something accepted, the most helpful first. */
export const helpers = async ({ db = community() }: Deps = {}) => {
  const rows: Db[] = await db.translationSuggestion.findMany({ where: { status: { in: ["accepted", "replaced"] }, NOT: { authorName: null } }, select: { authorId: true, authorName: true } })
  const people = new Map<string, { name: string; count: number }>()
  for (const row of rows) {
    const person = people.get(row.authorId) ?? { name: row.authorName as string, count: 0 }
    person.count++
    people.set(row.authorId, person)
  }
  return [...people.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/** For the team: what waits or was accepted, with what is shown today. */
export const waitingSuggestions = async (filter: { language?: string | null; state?: string | null; page?: number }, { db = community(), texts = LISTS }: Deps = {}) => {
  const where = { status: filter.state === "accepted" ? "accepted" : "waiting", ...(filter.language ? { language: languageOf(filter.language) } : {}) }
  const page = Math.max(0, Math.min(1000, Math.floor(filter.page ?? 0) || 0))
  const [rows, total]: [Db[], number] = await Promise.all([
    db.translationSuggestion.findMany({ where, orderBy: filter.state === "accepted" ? { reviewedAt: "desc" } : { createdAt: "asc" }, skip: page * PAGE, take: PAGE }),
    db.translationSuggestion.count({ where }),
  ])
  const languages = [...new Set(rows.map((row) => row.language as string))]
  const accepted = Object.fromEntries(await Promise.all(languages.map(async (language) => [language, await acceptedOf(language, db)] as const)))
  return {
    suggestions: rows.map((row) => {
      const entry = indexOf(texts).byHash.get(row.sourceHash)
      return {
        id: row.id as string,
        language: row.language as TranslationLanguage,
        languageName: TRANSLATION_LANGUAGES[row.language as TranslationLanguage] ?? (row.language as string),
        source: row.source as string,
        words: row.text as string,
        now: (accepted[row.language]?.[row.source] ?? fromFiles(row.source, row.language, texts)) as string | null,
        parts: entry?.parts ?? [],
        name: (row.authorName as string | null) ?? null,
        at: new Date(row.createdAt ?? Date.now()).toISOString(),
      }
    }),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
  }
}
export type WaitingSuggestion = Awaited<ReturnType<typeof waitingSuggestions>>["suggestions"][number]

/** Accept, also with a corrected wording, or decline. Declining something accepted takes it off the pages again. */
export const reviewSuggestion = async (input: { actor: TeamActor; id: string; step: unknown; words?: unknown }, { db = community(), texts = LISTS }: Deps = {}) => {
  const row: Db | null = await db.translationSuggestion.findUnique({ where: { id: input.id } })
  if (!row) throw new CommunityError("not_found", 404)
  const data = { reviewedBy: input.actor.discordId, reviewedAt: new Date() }
  const log = (action: string, work: () => Promise<unknown>) => audited({ actor: input.actor, area: "translations", action, target: row.id, details: { language: row.language } }, work, db as never)
  if (input.step === "decline") {
    await log("decline_translation", () => db.translationSuggestion.update({ where: { id: row.id }, data: { ...data, status: "declined" } }))
  } else if (input.step === "accept") {
    const entry = indexOf(texts).byHash.get(row.sourceHash)
    if (!entry) throw new CommunityError("text_gone", 404)
    const words = checkWords(entry, input.words === undefined ? row.text : input.words)
    await log("accept_translation", () =>
      db.$transaction(async (tx: Db) => {
        // Only one version of a sentence is shown. The older one keeps its place on the list of helpers.
        await tx.translationSuggestion.updateMany({ where: { language: row.language, sourceHash: row.sourceHash, status: "accepted", NOT: { id: row.id } }, data: { status: "replaced" } })
        await tx.translationSuggestion.update({ where: { id: row.id }, data: { ...data, text: words, status: "accepted" } })
      }))
  } else throw new CommunityError("nothing_to_change")
  forgetOverlays()
}

const overlays = new Map<string, { until: number; texts: Record<string, string> }>()
export const forgetOverlays = () => overlays.clear()

/** Goes out with every page, so only what the website needs and what the file does not say yet. */
const newForWebsite = async (language: string, db: Db, texts: TextLists) => {
  const { byHash } = indexOf(texts)
  return Object.fromEntries(Object.entries(await acceptedOf(language, db)).filter(([text, words]) => byHash.get(hashOf(text))?.parts.includes("website") && CATALOGS[language as UiLanguage]?.[text] !== words))
}

/** Accepted texts of a language. Asked for with every page, so one answer is kept for a minute. */
export const overlayFor = async (language: string, deps: Deps = {}): Promise<Record<string, string>> => {
  if (language === "en") return {}
  if (deps.db) return newForWebsite(language, deps.db, deps.texts ?? LISTS)
  const kept = overlays.get(language)
  if (kept && kept.until > Date.now()) return kept.texts
  let texts = kept?.texts ?? {}
  try {
    texts = await newForWebsite(language, community(), LISTS)
  } catch {
    // Without the database the files are enough.
  }
  overlays.set(language, { until: Date.now() + 60_000, texts })
  return texts
}

/** Accepted texts of the bot, by language. The bot asks for them at its start and every hour. */
export const overlaysForBot = async ({ db = community(), texts = LISTS }: Deps = {}) => {
  const rows: Db[] = await db.translationSuggestion.findMany({ where: { status: "accepted" }, orderBy: { reviewedAt: "asc" }, select: { language: true, source: true, text: true, reviewedAt: true } })
  const languages: Record<string, Record<string, string>> = {}
  for (const row of rows) if (Object.hasOwn(texts.bot, row.source)) (languages[row.language] ??= {})[row.source] = row.text
  return { languages }
}

/** The language file with everything accepted, ready for lib/i18n/messages or bot/src/locales. */
export const exportTranslations = async (languageValue: unknown, partValue: unknown, { db = community(), texts = LISTS }: Deps = {}): Promise<Record<string, string>> => {
  const language = languageOf(languageValue)
  const accepted = await acceptedOf(language, db)
  const wordsFor = (text: string) => accepted[text] ?? fromFiles(text, language, texts) ?? ""
  if (partOf(partValue) === "bot") return { [NAME_KEY]: TRANSLATION_LANGUAGES[language], ...Object.fromEntries(Object.keys(texts.bot).map((text) => [text, wordsFor(text)])) }
  const { catalog, inline } = texts.website
  // Same order as in scripts/i18n.mjs, so that the difference on GitHub stays small.
  const keys = [...new Set([...catalog, ...(language === "de" ? [] : inline), ...Object.keys(CATALOGS[language as UiLanguage] ?? {})])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  return Object.fromEntries(keys.map((text) => [text, wordsFor(text)]))
}
