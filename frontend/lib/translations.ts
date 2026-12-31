/**
 * Translations by volunteers (docs/translations.md). They suggest on /translate or, once they
 * belong to the translators, in the Control Panel. The team accepts or declines. Accepted texts
 * lie over the language files at once and can be exported, so that the next version contains them.
 */
import crypto from "crypto"
import { COMMAND_NAMES } from "./command-names"
import { clean, community, CommunityError, isDuplicate, type Db } from "./community/core"
import { errand } from "./community/outbox"
import { CATALOGS } from "./i18n/catalogs"
import { DRAFTS } from "./i18n/drafts"
import { isStandard, isUiLanguage, LANGUAGE_CODES, LANGUAGES, offerLanguages, STANDARD_LANGUAGES, type UiLanguage } from "./i18n/languages"
import { layOver } from "./i18n/translate"
import { MORE_CATALOGS } from "./i18n/more-catalogs"
import { isFarEnough } from "./i18n/share"
import { AREAS, fromFiles, hashOf, indexOf, LISTS, standsInCode, type Area, type Entry, type Part, type TextLists } from "./i18n/source-texts"
import { audited, type TeamActor } from "./team/audit"
import { checkWords } from "./translation-rules"
import { logError } from "./utils/error-handling"

export { hashOf, type Area, type Part, type TextLists }

/** Languages that can be translated into, most of them not online yet. */
export const TRANSLATION_LANGUAGES = { fr: "Français", es: "Español", it: "Italiano", nl: "Nederlands", pl: "Polski", pt: "Português", tr: "Türkçe", de: "Deutsch" } as const
export type TranslationLanguage = keyof typeof TRANSLATION_LANGUAGES
export const TRANSLATION_CODES = Object.keys(TRANSLATION_LANGUAGES) as TranslationLanguage[]

type Deps = { db?: Db; texts?: TextLists }

const PAGE = 20
/** So many can be decided at once. */
const AT_ONCE = 100
const NAME_KEY = "@language"

export const languageOf = (value: unknown): TranslationLanguage => {
  if (typeof value !== "string" || !Object.hasOwn(TRANSLATION_LANGUAGES, value)) throw new CommunityError("unknown_language")
  return value as TranslationLanguage
}
const partOf = (value: unknown): Part | null => (value === "website" || value === "bot" ? value : null)
const areaOf = (value: unknown): Area | null => (AREAS as readonly unknown[]).includes(value) ? (value as Area) : null
const pageOf = (value: unknown) => Math.max(0, Math.min(1000, Math.floor(Number(value)) || 0))

const acceptedOf = async (language: string, db: Db): Promise<Record<string, string>> => {
  const rows: Db[] = await db.translationSuggestion.findMany({ where: { language, status: "accepted" }, orderBy: { reviewedAt: "asc" }, select: { source: true, text: true, reviewedAt: true } })
  return Object.fromEntries(rows.map((row) => [row.source, row.text]))
}

/** The text of a language as it is used now, for the check of names that must not appear twice. */
const nowIn = (language: string, accepted: Record<string, string>, texts: TextLists) => (key: string) => accepted[key] ?? fromFiles(key, language, texts)
const isDone = (entry: Entry, language: string, accepted: { has: (_text: string) => boolean }, texts: TextLists) => accepted.has(entry.text) || Boolean(fromFiles(entry.text, language, texts)) || standsInCode(entry, language, texts)

// ------------------------------------------------------------------ for volunteers
export type TextFilter = { language: unknown; part?: unknown; area?: unknown; state?: string | null; order?: string | null; q?: string | null; page?: number }

/** Sentences to translate. "open" leaves out what is translated and what this person has already suggested, "draft" shows what an import has prepared. */
export const listTexts = async (filter: TextFilter, me: string | null, { db = community(), texts = LISTS }: Deps = {}) => {
  const language = languageOf(filter.language)
  const part = partOf(filter.part)
  const area = areaOf(filter.area)
  const q = clean(filter.q, 100).toLowerCase()
  const [accepted, own, prepared]: [Record<string, string>, Db[], Db[]] = await Promise.all([
    acceptedOf(language, db),
    me ? db.translationSuggestion.findMany({ where: { language, authorId: me }, select: { sourceHash: true, text: true, status: true, reason: true } }) : [],
    db.translationSuggestion.findMany({ where: { language, status: "draft" }, select: { sourceHash: true, text: true } }),
  ])
  const mine = new Map(own.map((row) => [row.sourceHash as string, { words: row.text as string, status: row.status as string, reason: (row.reason as string | null) ?? null }]))
  const drafts = new Map(prepared.map((row) => [row.sourceHash as string, row.text as string]))
  const { list, near } = indexOf(texts)
  const found = list.flatMap((entry) => {
    if ((part && !entry.parts.includes(part)) || (area && !entry.areas.includes(area)) || standsInCode(entry, language, texts)) return []
    const now = accepted[entry.text] ?? fromFiles(entry.text, language, texts)
    const draft = now ? null : (drafts.get(entry.hash) ?? null)
    const done = Boolean(now) || mine.get(entry.hash)?.status === "waiting"
    if (filter.state !== "all" && (done || (filter.state === "draft" && !draft))) return []
    if (q && ![entry.text, now, draft].some((words) => words?.toLowerCase().includes(q))) return []
    return [{ entry, now, draft }]
  })
  if (filter.order === "place") found.sort((a, b) => (a.entry.order || Infinity) - (b.entry.order || Infinity) || 0)
  const pages = Math.max(1, Math.ceil(found.length / PAGE))
  const page = Math.min(pages - 1, pageOf(filter.page))
  return {
    texts: found.slice(page * PAGE, (page + 1) * PAGE).map(({ entry: { hash, text, parts, areas, kind, limit, places, about }, now, draft }) => ({ hash, text, parts, areas, kind, limit, places, about, near: near.get(hash) ?? [], now, draft, mine: mine.get(hash) ?? null })),
    total: found.length,
    page,
    pages,
  }
}
export type TextRow = Awaited<ReturnType<typeof listTexts>>["texts"][number]

type Count = { done: number; total: number }
/** How far each language is, altogether and by area. Only what the team has checked counts as done. */
export const progress = async ({ db = community(), texts = LISTS }: Deps = {}) => {
  const rows: Db[] = await db.translationSuggestion.findMany({ where: { status: { in: ["accepted", "waiting", "draft"] } }, select: { language: true, source: true, status: true } })
  return TRANSLATION_CODES.map((code) => {
    const own = rows.filter((row) => row.language === code)
    const seen = new Set(own.filter((row) => row.status !== "waiting").map((row) => row.source as string))
    return {
      code,
      name: TRANSLATION_LANGUAGES[code],
      ...countDone(code, new Set(own.filter((row) => row.status === "accepted").map((row) => row.source as string)), texts),
      waiting: own.filter((row) => row.status === "waiting").length,
      drafts: own.filter((row) => row.status === "draft").length,
      /** Drafts that came with this version and are not taken over yet. */
      prepared: Object.keys(DRAFTS[code] ?? {}).filter((text) => !seen.has(text) && !fromFiles(text, code, texts)).length,
      online: (LANGUAGE_CODES as string[]).includes(code),
    }
  })
}
export type Progress = Awaited<ReturnType<typeof progress>>[number]

const countDone = (code: string, accepted: Set<string>, texts: TextLists): Count & { areas: Record<Area, Count> } => {
  const areas = Object.fromEntries(AREAS.map((area) => [area, { done: 0, total: 0 }])) as Record<Area, Count>
  const { list } = indexOf(texts)
  let all = 0
  for (const entry of list) {
    const done = isDone(entry, code, accepted, texts)
    if (done) all++
    for (const area of entry.areas) {
      areas[area].total++
      if (done) areas[area].done++
    }
  }
  return { done: all, total: list.length, areas }
}

export type Suggestion = { discordId: string; name?: string | null; named: boolean; language: unknown; hash: unknown; words: unknown }
const publicName = (input: { name?: string | null; named: boolean }) => (input.named ? clean(input.name, 60) || null : null)

export const suggest = async (input: Suggestion, { db = community(), texts = LISTS }: Deps = {}) => {
  const language = languageOf(input.language)
  const entry = indexOf(texts).byHash.get(String(input.hash))
  if (!entry || standsInCode(entry, language, texts)) throw new CommunityError("text_gone", 404)
  const words = checkWords(entry, input.words, entry.kind === "name" ? nowIn(language, await acceptedOf(language, db), texts) : undefined)
  const where = { language, sourceHash: entry.hash, authorId: input.discordId }
  const before: Db | null = await db.translationSuggestion.findFirst({ where })
  if (before?.status === "accepted") throw new CommunityError("already_accepted", 409)
  const data = { text: words, status: "waiting", reason: null, reviewedBy: null, reviewedAt: null }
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

/** The own suggestions of a person and what became of them, the latest first. */
export const mySuggestions = async (me: string, filter: { language?: unknown; state?: unknown; page?: unknown }, { db = community(), texts = LISTS }: Deps = {}) => {
  const states = ["waiting", "accepted", "declined"]
  const where = {
    authorId: me,
    status: states.includes(String(filter.state)) ? (filter.state === "accepted" ? { in: ["accepted", "replaced"] } : filter.state) : { in: [...states, "replaced"] },
    ...(filter.language ? { language: languageOf(filter.language) } : {}),
  }
  const page = pageOf(filter.page)
  const [rows, total]: [Db[], number] = await Promise.all([db.translationSuggestion.findMany({ where, orderBy: { updatedAt: "desc" }, skip: page * PAGE, take: PAGE }), db.translationSuggestion.count({ where })])
  return {
    suggestions: rows.map((row) => ({
      id: row.id as string,
      hash: row.sourceHash as string,
      language: row.language as TranslationLanguage,
      source: row.source as string,
      words: row.text as string,
      status: row.status as "waiting" | "accepted" | "declined" | "replaced",
      reason: (row.reason as string | null) ?? null,
      gone: !indexOf(texts).byHash.has(row.sourceHash),
      at: new Date(row.updatedAt ?? row.createdAt ?? Date.now()).toISOString(),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
  }
}
export type OwnSuggestion = Awaited<ReturnType<typeof mySuggestions>>["suggestions"][number]

/** Takes back what nobody has accepted yet. */
export const withdrawSuggestion = async (me: string, id: unknown, { db = community() }: Deps = {}) => {
  const { count } = await db.translationSuggestion.deleteMany({ where: { id: String(id), authorId: me, status: { in: ["waiting", "declined"] } } })
  if (!count) throw new CommunityError("not_found", 404)
}

/** On the list of helpers, or off it again. Counts for everything the person has written. */
export const nameMe = async (input: { discordId: string; name?: string | null; named: boolean }, { db = community() }: Deps = {}) => {
  await db.translationSuggestion.updateMany({ where: { authorId: input.discordId }, data: { authorName: publicName(input) } })
  await db.translator.updateMany({ where: { discordId: input.discordId }, data: { showName: input.named } })
}

export const isNamed = async (discordId: string, { db = community() }: Deps = {}) =>
  Boolean((await db.translationSuggestion.findFirst({ where: { authorId: discordId, NOT: { authorName: null } } })) ?? (await db.translator.findFirst({ where: { discordId, showName: true } })))

/** Everybody who agreed to be named: the translators, and whoever had something accepted. The most helpful first. */
export const helpers = async ({ db = community() }: Deps = {}) => {
  const [rows, team]: [Db[], Db[]] = await Promise.all([
    db.translationSuggestion.findMany({ where: { status: { in: ["accepted", "replaced"] }, NOT: { authorName: null } }, select: { authorId: true, authorName: true } }),
    db.translator.findMany({ where: { state: "in", showName: true }, select: { discordId: true, name: true, language: true } }),
  ])
  const people = new Map<string, { name: string; count: number; languages: string[] }>()
  const person = (id: string, name: string) => people.get(id) ?? people.set(id, { name, count: 0, languages: [] }).get(id)!
  for (const row of team) person(row.discordId, row.name).languages.push(TRANSLATION_LANGUAGES[row.language as TranslationLanguage] ?? row.language)
  for (const row of rows) person(row.authorId, row.authorName).count++
  return [...people.values()].filter((entry) => entry.name).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

// ------------------------------------------------------------------ for the team
/** What waits, was prepared or was accepted, with what is shown today. */
export const waitingSuggestions = async (filter: { language?: string | null; state?: string | null; area?: string | null; q?: string | null; page?: number }, { db = community(), texts = LISTS }: Deps = {}) => {
  const state = ["accepted", "draft", "declined"].includes(filter.state ?? "") ? filter.state! : "waiting"
  const area = areaOf(filter.area)
  const q = clean(filter.q, 100)
  const { list, byHash, near } = indexOf(texts)
  const where = {
    status: state,
    ...(filter.language ? { language: languageOf(filter.language) } : {}),
    ...(area ? { sourceHash: { in: list.filter((entry) => entry.areas.includes(area)).map((entry) => entry.hash) } } : {}),
    ...(q ? { OR: [{ source: { contains: q } }, { text: { contains: q } }] } : {}),
  }
  const page = pageOf(filter.page)
  const [rows, total]: [Db[], number] = await Promise.all([
    db.translationSuggestion.findMany({ where, orderBy: state === "waiting" || state === "draft" ? { createdAt: "asc" } : { reviewedAt: "desc" }, skip: page * PAGE, take: PAGE }),
    db.translationSuggestion.count({ where }),
  ])
  const languages = [...new Set(rows.map((row) => row.language as string))]
  const accepted = Object.fromEntries(await Promise.all(languages.map(async (language) => [language, await acceptedOf(language, db)] as const)))
  const authors = [...new Set(rows.map((row) => row.authorId).filter(Boolean))]
  const team = new Set(authors.length ? (await db.translator.findMany({ where: { discordId: { in: authors }, state: "in" } })).map((row: Db) => `${row.discordId} ${row.language}`) : [])
  return {
    suggestions: rows.map((row) => {
      const entry = byHash.get(row.sourceHash)
      return {
        id: row.id as string,
        language: row.language as TranslationLanguage,
        languageName: TRANSLATION_LANGUAGES[row.language as TranslationLanguage] ?? (row.language as string),
        source: row.source as string,
        words: row.text as string,
        now: (accepted[row.language]?.[row.source] ?? fromFiles(row.source, row.language, texts)) as string | null,
        areas: entry?.areas ?? [],
        kind: entry?.kind ?? null,
        limit: entry?.limit ?? 5000,
        about: entry?.about ?? null,
        places: entry?.places ?? [],
        near: entry ? (near.get(entry.hash) ?? []) : [],
        reason: (row.reason as string | null) ?? null,
        name: (row.authorName as string | null) ?? null,
        /** Written by somebody who belongs to the translators of this language. */
        translator: team.has(`${row.authorId} ${row.language}`),
        at: new Date(row.createdAt ?? Date.now()).toISOString(),
      }
    }),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
  }
}
export type WaitingSuggestion = Awaited<ReturnType<typeof waitingSuggestions>>["suggestions"][number]

type Decision = { step: unknown; words?: unknown; reason?: unknown }
type Decided = { row: Db; work: () => Promise<unknown> }

/** Checks a decision and returns what has to be written for it. */
const prepare = async (row: Db, decision: Decision, actor: TeamActor, { db, texts }: Required<Deps>): Promise<Decided> => {
  const data = { reviewedBy: actor.discordId, reviewedAt: new Date() }
  if (decision.step === "decline") {
    // Nobody waits for an answer about a draft.
    if (row.status === "draft") return { row, work: () => db.translationSuggestion.deleteMany({ where: { id: row.id } }) }
    return { row, work: () => db.translationSuggestion.update({ where: { id: row.id }, data: { ...data, status: "declined", reason: clean(decision.reason, 500) || null } }) }
  }
  if (decision.step !== "accept") throw new CommunityError("nothing_to_change")
  const entry = indexOf(texts).byHash.get(row.sourceHash)
  if (!entry) throw new CommunityError("text_gone", 404)
  const now = entry.kind === "name" ? nowIn(row.language, await acceptedOf(row.language, db), texts) : undefined
  const words = checkWords(entry, decision.words === undefined ? row.text : decision.words, now)
  return {
    row,
    work: () =>
      db.$transaction(async (tx: Db) => {
        const same = { language: row.language, sourceHash: row.sourceHash, NOT: { id: row.id } }
        // Only one version of a sentence is shown. The older one keeps its place on the list of helpers.
        await tx.translationSuggestion.updateMany({ where: { ...same, status: "accepted" }, data: { status: "replaced" } })
        await tx.translationSuggestion.deleteMany({ where: { ...same, status: "draft" } })
        await tx.translationSuggestion.update({ where: { id: row.id }, data: { ...data, text: words, status: "accepted", reason: null } })
      }),
  }
}

const afterwards = async (languages: string[], authors: string[], actor: TeamActor, { db, texts }: Required<Deps>) => {
  forgetOverlays()
  // The bot asks once a minute. One errand is enough for everything that was decided until then.
  if (!(await db.communityOutbox.findFirst({ where: { kind: "translations" } }))) await errand({ kind: "translations" }, db)
  for (const language of languages) await goOnline(language, actor, { db, texts })
  // Loaded here, because the rewards ask this module how much somebody has done.
  const { thank } = await import("./community/translators")
  for (const author of authors) await thank(author, db).catch((error) => logError("[VectoBeat] Reward for a translation not given:", error))
}

/** Accept, also with a corrected wording, or decline with a reason. Declining something accepted takes it off the pages again. */
export const reviewSuggestion = async (input: { actor: TeamActor; id: string } & Decision, { db = community(), texts = LISTS }: Deps = {}) => {
  const row: Db | null = await db.translationSuggestion.findUnique({ where: { id: input.id } })
  if (!row) throw new CommunityError("not_found", 404)
  const { work } = await prepare(row, input, input.actor, { db, texts })
  await audited({ actor: input.actor, area: "translations", action: input.step === "accept" ? "accept_translation" : "decline_translation", target: row.id, details: { language: row.language } }, work, db as never)
  await afterwards([row.language], input.step === "accept" && row.authorId ? [row.authorId] : [], input.actor, { db, texts })
}

/** The same decision for many. What cannot be accepted, for example because a placeholder is missing, stays and is counted. */
export const reviewMany = async (input: { actor: TeamActor; ids: unknown; step: unknown; reason?: unknown }, { db = community(), texts = LISTS }: Deps = {}) => {
  if (input.step !== "accept" && input.step !== "decline") throw new CommunityError("nothing_to_change")
  const ids = [...new Set(Array.isArray(input.ids) ? input.ids.filter((id): id is string => typeof id === "string") : [])].slice(0, AT_ONCE)
  if (!ids.length) throw new CommunityError("nothing_to_change")
  const rows: Db[] = await db.translationSuggestion.findMany({ where: { id: { in: ids } } })
  const done: Db[] = []
  await audited({ actor: input.actor, area: "translations", action: input.step === "accept" ? "accept_translations" : "decline_translations", details: { count: rows.length } }, async () => {
    // One after the other: two names in the same list must not become the same.
    for (const row of rows) {
      try {
        await (await prepare(row, input, input.actor, { db, texts })).work()
        done.push(row)
      } catch (error) {
        if (!(error instanceof CommunityError)) throw error
      }
    }
  }, db as never)
  const authors = input.step === "accept" ? done.flatMap((row) => (row.authorId ? [row.authorId as string] : [])) : []
  await afterwards([...new Set(done.map((row) => row.language as string))], [...new Set(authors)], input.actor, { db, texts })
  return { done: done.length, left: ids.length - done.length }
}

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

// ------------------------------------------------------------------ which languages are online
/** Once enough is checked, everybody can choose the language. It stays online, also when new English texts are added later. */
const goOnline = async (code: string, actor: TeamActor, { db, texts }: Required<Deps>) => {
  if (!isUiLanguage(code) || (STANDARD_LANGUAGES as readonly string[]).includes(code) || (await db.onlineLanguage.findFirst({ where: { language: code } }))) return
  if (!isFarEnough(countDone(code, new Set(Object.keys(await acceptedOf(code, db))), texts))) return
  await audited({ actor, area: "translations", action: "language_online", target: code }, () => db.onlineLanguage.create({ data: { language: code } }), db as never)
  forgetOverlays()
}

const ORDER = Object.keys(LANGUAGES) as UiLanguage[]
/** Languages whose files alone are far enough, for a website without its database. */
let ready: UiLanguage[] | null = null

export const onlineLanguages = async ({ db = community(), texts = LISTS }: Deps = {}): Promise<UiLanguage[]> => {
  const files = texts === LISTS && ready ? ready : ORDER.filter((code) => MORE_CATALOGS[code] && Object.keys(MORE_CATALOGS[code]).length > 0 && isFarEnough(countDone(code, new Set(), texts)))
  if (texts === LISTS) ready = files
  const rows: Db[] = await db.onlineLanguage.findMany()
  return ORDER.filter((code) => (STANDARD_LANGUAGES as readonly string[]).includes(code) || files.includes(code) || rows.some((row) => row.language === code))
}

let onlineUntil = 0
/** Brings the list of lib/i18n/languages.ts up to date, at most once a minute. */
export const refreshOnline = async () => {
  if (onlineUntil > Date.now()) return
  onlineUntil = Date.now() + 60_000
  try {
    offerLanguages(await onlineLanguages())
  } catch {
    // Without the database the last list counts.
  }
}

// ------------------------------------------------------------------ on the pages and in the bot
type Pack = { until: number; texts: Record<string, string>; key: string }
const overlays = new Map<string, Pack>()
export const forgetOverlays = () => {
  overlays.clear()
  onlineUntil = 0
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
