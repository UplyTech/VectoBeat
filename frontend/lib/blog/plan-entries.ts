/** The list of articles that wait for their day. */
import { CommunityError, type Db } from "@/lib/community/core"
import { errand } from "@/lib/community/outbox"
import { allArticles, type Article, type ArticleLanguage, type ArticleText } from "./articles"
import { slotOn, addDays, dayOf, type PlanSettings } from "./plan-times"

/**
 * When the articles of content/blog come out. The first one is published by hand in the team area,
 * from then on one follows every two days. What visitors read of it is in public.ts. Described in docs/blog.md.
 */
export const ID = "main"

export type Edited = Partial<Record<ArticleLanguage, ArticleText>>
export type Row = { slug: string; position: number; state: "waiting" | "skipped" | "out"; edited: Edited | null; views: number; publishedAt: Date | null }
type Entry = Row & { article: Article }

/** The plan with the texts from the files. New files get their row here, rows without a file are left out. */
export const entriesOf = async (db: Db): Promise<Entry[]> => {
  const rows = new Map<string, Row>((await db.blogPlan.findMany()).map((row: Row) => [row.slug, row]))
  const missing = allArticles().filter(({ slug }) => !rows.has(slug)).map(({ slug, order }) => ({ slug, position: order, state: "waiting" as const }))
  // Another instance may be doing the same right now.
  if (missing.length) await db.blogPlan.createMany({ data: missing, skipDuplicates: true })
  for (const row of missing) rows.set(row.slug, { ...row, edited: null, views: 0, publishedAt: null })
  const entries: Entry[] = allArticles().map((article) => ({ ...rows.get(article.slug)!, article }))
  return entries.sort((a, b) => a.position - b.position || a.slug.localeCompare(b.slug))
}

export const waitingIn = (entries: Entry[]) => entries.filter((entry) => entry.state === "waiting")
export const textOf = ({ edited, article }: Pick<Entry, "edited" | "article">, language: ArticleLanguage): ArticleText => edited?.[language] ?? article.texts[language]

/** When each waiting article comes out if nothing changes, by its slug. Empty while the plan does not run. */
export const plannedTimes = ({ running, nextAt, hour, everyDays, timeZone }: PlanSettings, entries: Entry[]) =>
  new Map(running && nextAt ? waitingIn(entries).map(({ slug }, index) => [slug, index ? slotOn(addDays(dayOf(nextAt, timeZone), index * everyDays), hour, timeZone) : nextAt]) : [])

// ---------------------------------------------------------------- publishing
/** Publishes the first of these that still waits, and orders the message for our Discord server. */
export const release = async (slugs: string[], now: Date, db: Db) => {
  for (const slug of slugs) {
    const { count } = await db.blogPlan.updateMany({ where: { slug, state: "waiting" }, data: { state: "out", publishedAt: now } })
    if (!count) continue
    await errand({ kind: "article", slug }, db)
    return slug
  }
  return null
}

export const refused = () => new CommunityError("changed_meanwhile", 409)
