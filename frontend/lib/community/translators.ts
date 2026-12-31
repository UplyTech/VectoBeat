/** People who translate VectoBeat with us: sign-up, decision of the team, and what they get for it (docs/translations.md). */
import { languageOf, nameMe, TRANSLATION_CODES, TRANSLATION_LANGUAGES, type TranslationLanguage } from "../translations"
import { may } from "../team/roles"
import { unlock } from "./achievement-store"
import { clean, community, CommunityError, type Db } from "./core"
import { errand } from "./outbox"
import { daysFor } from "./translator-rules"

/** waiting: signed up. in: translates with us. out: declined, or no longer with us. */
export type TranslatorState = "waiting" | "in" | "out"
export type Translator = { discordId: string; language: TranslationLanguage; languageName: string; name: string; wish: string; showName: boolean; state: TranslatorState; message: string; createdAt: string; decidedAt: string | null }

const DAY_MS = 86_400_000
/** So long after a "no" one can sign up for the same language again. */
export const WAIT_DAYS = 14
const SOURCE = "translation"
const ROLE = "translator"

const show = (row: Db): Translator => ({
  discordId: row.discordId,
  language: row.language,
  languageName: TRANSLATION_LANGUAGES[row.language as TranslationLanguage] ?? row.language,
  name: row.name,
  wish: row.wish,
  showName: row.showName,
  state: row.state,
  message: row.message,
  createdAt: new Date(row.createdAt ?? Date.now()).toISOString(),
  decidedAt: row.decidedAt ? new Date(row.decidedAt).toISOString() : null,
})

/** The own entries of a person, one for each language. Without the ID, for the pages. */
export type OwnEntry = Omit<Translator, "discordId">
export const entriesOf = async (discordId: string, db: Db = community()): Promise<OwnEntry[]> =>
  (await db.translator.findMany({ where: { discordId }, orderBy: { createdAt: "asc" } })).map((row: Db) => {
    const { discordId: _own, ...entry } = show(row)
    return entry
  })

/** Languages a person works on in the Control Panel. The team can look into all of them. */
export const languagesOf = async (discordId: string, role: unknown, db: Db = community()): Promise<TranslationLanguage[]> => {
  if (may(role, "translations")) return [...TRANSLATION_CODES]
  const rows: Db[] = await db.translator.findMany({ where: { discordId, state: "in" } })
  return TRANSLATION_CODES.filter((code) => rows.some((row) => row.language === code))
}

const isLast = async (discordId: string, language: string, db: Db) => !(await db.translator.findFirst({ where: { discordId, state: "in", NOT: { language } } }))

export const signUpToTranslate = async (person: { id: string; name: string }, input: Record<string, unknown>, db: Db = community(), now = new Date()) => {
  const language = languageOf(input.language)
  const wish = clean(input.wish, 1000)
  const showName = input.showName === true
  const name = clean(person.name, 80)
  const own: Db | null = await db.translator.findFirst({ where: { discordId: person.id, language } })
  if (own?.state !== "in" && wish.length < 10) throw new CommunityError("wish_needed")
  if (own?.state === "out" && own.decidedAt && now.getTime() - new Date(own.decidedAt).getTime() < WAIT_DAYS * DAY_MS) throw new CommunityError("signed_up_too_soon", 409)
  const where = { discordId_language: { discordId: person.id, language } }
  const again = own?.state === "out" ? { state: "waiting", message: "", decidedAt: null, decidedBy: null, createdAt: now } : {}
  await db.translator.upsert({ where, update: { name, showName, ...(own?.state === "in" ? {} : { wish }), ...again }, create: { discordId: person.id, language, name, wish, showName, state: "waiting", message: "" } })
  // One answer about the name counts for everything the person has written.
  await nameMe({ discordId: person.id, name, named: showName }, { db })
}

/** The person stops. Their entry goes, accepted texts stay, and so do Pro days they have already used. */
export const stopTranslating = async (discordId: string, languageValue: unknown, db: Db = community()) => {
  const language = languageOf(languageValue)
  const own: Db | null = await db.translator.findFirst({ where: { discordId, language } })
  if (!own) return
  await db.translator.deleteMany({ where: { discordId, language } })
  if (own.state === "in" && (await isLast(discordId, language, db))) await errand({ kind: "role", userId: discordId, role: ROLE, on: false }, db)
}

/** Who waits first, then the others by language. */
export const listTranslators = async (db: Db = community()): Promise<Array<Translator & { accepted: number }>> => {
  const rows: Db[] = await db.translator.findMany({ orderBy: { createdAt: "asc" }, take: 1000 })
  const done: Db[] = rows.length ? await db.translationSuggestion.findMany({ where: { authorId: { in: rows.map((row) => row.discordId) }, status: { in: ["accepted", "replaced"] } }, select: { authorId: true, language: true } }) : []
  return rows.map((row) => ({ ...show(row), accepted: done.filter((entry) => entry.authorId === row.discordId && entry.language === row.language).length }))
}

/** Decision of the team. The person gets it as a private message on Discord and reads it on the website. */
export const decideTranslator = async (input: { discordId: string; language: unknown; state: unknown; message?: unknown; by: string }, db: Db = community(), now = new Date()) => {
  const language = languageOf(input.language)
  const row: Db | null = await db.translator.findFirst({ where: { discordId: input.discordId, language } })
  if (!row) throw new CommunityError("person_missing", 404)
  const { state } = input
  if (state !== "in" && state !== "out") throw new CommunityError("not_allowed")
  if (row.state === state) throw new CommunityError("nothing_to_change")
  const message = clean(input.message, 1000)
  if (state === "out" && message.length < 5) throw new CommunityError("reason_needed")
  const wasIn = row.state === "in"
  await db.translator.updateMany({ where: { discordId: input.discordId, language }, data: { state, message, decidedBy: input.by, decidedAt: now } })
  if (state === "in" || (wasIn && (await isLast(input.discordId, language, db)))) await errand({ kind: "role", userId: input.discordId, role: ROLE, on: state === "in" }, db)
  await errand({ kind: "translator", userId: input.discordId, language: TRANSLATION_LANGUAGES[language], on: state === "in", message, path: state === "in" ? "/control-panel/translate" : "/translate" }, db)
  if (state === "in") await thank(input.discordId, db)
}

// ------------------------------------------------------------------ rewards
/**
 * Accepted texts that count: in languages the person was taken in for, and not accepted by
 * themselves. A text that was improved later still counts for whoever wrote it first.
 */
export const countedTexts = async (discordId: string, db: Db = community()): Promise<number> => {
  const languages = (await db.translator.findMany({ where: { discordId, state: "in" } })).map((row: Db) => row.language)
  if (!languages.length) return 0
  return db.translationSuggestion.count({ where: { authorId: discordId, language: { in: languages }, status: { in: ["accepted", "replaced"] }, NOT: { reviewedBy: discordId } } })
}

/** Badge and points, after something was accepted. */
export const thank = async (discordId: string, db: Db = community()) => {
  const translations = await countedTexts(discordId, db)
  if (translations) await unlock("person", discordId, { translations }, db)
}

const usedDays = async (discordId: string, db: Db): Promise<number> => (await db.proDay.findMany({ where: { discordId, source: SOURCE } })).reduce((sum: number, row: Db) => sum + row.days, 0)

export const rewardOf = async (discordId: string, db: Db = community()) => {
  const texts = await countedTexts(discordId, db)
  return { texts, days: Math.max(0, daysFor(texts) - (await usedDays(discordId, db))) }
}
export type Reward = Awaited<ReturnType<typeof rewardOf>>

/** All days that are ready go to one server the person runs. They come after days that are already there. */
export const takeTranslatorDays = async (discordId: string, guild: { id: string; name: string }, db: Db = community(), now = new Date()) =>
  // Serializable: two clicks at the same time must not give the same days twice.
  db.$transaction(async (tx: Db) => {
    const { days } = await rewardOf(discordId, tx)
    if (!days) throw new CommunityError("no_days_yet", 409)
    const last = await tx.proDay.findMany({ where: { guildId: guild.id, endsAt: { gt: now } }, orderBy: { endsAt: "desc" }, take: 1 })
    const startsAt: Date = last[0]?.endsAt ?? now
    const endsAt = new Date(startsAt.getTime() + days * DAY_MS)
    await tx.proDay.create({ data: { guildId: guild.id, guildName: guild.name.slice(0, 120), discordId, source: SOURCE, days, startsAt, endsAt } })
    return { until: endsAt.toISOString(), days }
  }, { isolationLevel: "Serializable" })
