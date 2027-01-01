/** Texts and how far a language is. */
import { clean, community, type Db } from "../community/core"
import { DRAFTS } from "../i18n/drafts"
import { LANGUAGE_CODES } from "../i18n/languages"
import { AREAS, fromFiles, indexOf, LISTS, standsInCode, type Area, type TextLists } from "../i18n/source-texts"
import { languageOf, partOf, areaOf, acceptedOf, PAGE, pageOf, TRANSLATION_CODES, TRANSLATION_LANGUAGES, isDone, type Deps } from "./common"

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

export const countDone = (code: string, accepted: Set<string>, texts: TextLists): Count & { areas: Record<Area, Count> } => {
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
