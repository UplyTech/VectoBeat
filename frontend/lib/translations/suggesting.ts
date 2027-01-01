/** Suggestions of volunteers. */
import { clean, community, CommunityError, isDuplicate, type Db } from "../community/core"
import { indexOf, LISTS, standsInCode } from "../i18n/source-texts"
import { checkWords } from "../translation-rules"
import { languageOf, nowIn, acceptedOf, pageOf, PAGE, TRANSLATION_LANGUAGES, type Deps, type TranslationLanguage } from "./common"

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
