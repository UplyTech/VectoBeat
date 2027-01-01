/** The team checks suggestions. */
import { clean, community, CommunityError, type Db } from "../community/core"
import { errand } from "../community/outbox"
import { isUiLanguage, STANDARD_LANGUAGES } from "../i18n/languages"
import { isFarEnough } from "../i18n/share"
import { fromFiles, indexOf, LISTS } from "../i18n/source-texts"
import { audited, type TeamActor } from "../team/audit"
import { checkWords } from "../translation-rules"
import { logError } from "../utils/error-handling"
import { areaOf, languageOf, pageOf, PAGE, acceptedOf, TRANSLATION_LANGUAGES, nowIn, AT_ONCE, type Deps, type TranslationLanguage } from "./common"
import { forgetOverlays } from "./overlays"
import { countDone } from "./listing"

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
  const { thank } = await import("../community/translators")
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

// ------------------------------------------------------------------ which languages are online
/** Once enough is checked, everybody can choose the language. It stays online, also when new English texts are added later. */
const goOnline = async (code: string, actor: TeamActor, { db, texts }: Required<Deps>) => {
  if (!isUiLanguage(code) || (STANDARD_LANGUAGES as readonly string[]).includes(code) || (await db.onlineLanguage.findFirst({ where: { language: code } }))) return
  if (!isFarEnough(countDone(code, new Set(Object.keys(await acceptedOf(code, db))), texts))) return
  await audited({ actor, area: "translations", action: "language_online", target: code }, () => db.onlineLanguage.create({ data: { language: code } }), db as never)
  forgetOverlays()
}
