import { clean, community, CommunityError, type Db } from "@/lib/community/core"
import { errand } from "@/lib/community/outbox"
import { changed } from "@/lib/site-cache"
import { allArticles, ARTICLE_LANGUAGES, EXCERPT_LIMIT, TITLE_LIMIT, type Article, type ArticleLanguage, type ArticleText } from "./articles"

/**
 * When the articles of content/blog come out. The first one is published by hand in the team area,
 * from then on one follows every two days. What visitors read of it is in public.ts. Described in docs/blog.md.
 */
const ID = "main"
const DAY_MS = 86_400_000

type Edited = Partial<Record<ArticleLanguage, ArticleText>>
export type Row = { slug: string; position: number; state: "waiting" | "skipped" | "out"; edited: Edited | null; views: number; publishedAt: Date | null }
type Entry = Row & { article: Article }
export type PlanSettings = { running: boolean; hour: number; everyDays: number; timeZone: string; startedAt: Date | null; nextAt: Date | null; mailedUntil: Date }

// ---------------------------------------------------------------- times
/** "2027-03-28", the day at this moment in the time zone. */
export const dayOf = (at: Date, timeZone: string) => at.toLocaleDateString("sv-SE", { timeZone })
export const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)

/** The moment at which the clock in the time zone shows this day and hour, in summer and in winter. */
export const slotOn = (day: string, hour: number, timeZone: string) => {
  const wanted = Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`)
  const shown = (at: number) => Date.parse(`${new Date(at).toLocaleString("sv-SE", { timeZone }).replace(" ", "T")}Z`)
  // Twice, because the first guess can lie on the other side of the change of the clocks.
  const guess = wanted - (shown(wanted) - wanted)
  return new Date(guess - (shown(guess) - wanted))
}

type Clock = Pick<PlanSettings, "hour" | "everyDays" | "timeZone">
/** Counted from the day of the article before, so that two never come shortly after each other when the server was away. */
const slotAfter = (now: Date, { hour, everyDays, timeZone }: Clock) => slotOn(addDays(dayOf(now, timeZone), everyDays), hour, timeZone)
const nextTime = (now: Date, { hour, timeZone }: Clock) => {
  const today = slotOn(dayOf(now, timeZone), hour, timeZone)
  return today > now ? today : slotOn(addDays(dayOf(now, timeZone), 1), hour, timeZone)
}

// ---------------------------------------------------------------- reading
export const planSettings = async (db: Db, now = new Date()): Promise<PlanSettings> => {
  const read = () => db.blogPlanSettings.findUnique({ where: { id: ID } })
  const known = await read()
  if (known) return known
  // Everything that is there already counts as told, the weekly mail begins with what comes now.
  await db.blogPlanSettings.createMany({ data: [{ id: ID, running: false, hour: 17, everyDays: 2, timeZone: "Europe/Berlin", startedAt: null, nextAt: null, mailedUntil: now }], skipDuplicates: true })
  return read()
}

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
const waitingIn = (entries: Entry[]) => entries.filter((entry) => entry.state === "waiting")
export const textOf = ({ edited, article }: Pick<Entry, "edited" | "article">, language: ArticleLanguage): ArticleText => edited?.[language] ?? article.texts[language]

/** When each waiting article comes out if nothing changes, by its slug. Empty while the plan does not run. */
export const plannedTimes = ({ running, nextAt, hour, everyDays, timeZone }: PlanSettings, entries: Entry[]) =>
  new Map(running && nextAt ? waitingIn(entries).map(({ slug }, index) => [slug, index ? slotOn(addDays(dayOf(nextAt, timeZone), index * everyDays), hour, timeZone) : nextAt]) : [])

// ---------------------------------------------------------------- publishing
/** Publishes the first of these that still waits, and orders the message for our Discord server. */
const release = async (slugs: string[], now: Date, db: Db) => {
  for (const slug of slugs) {
    const { count } = await db.blogPlan.updateMany({ where: { slug, state: "waiting" }, data: { state: "out", publishedAt: now } })
    if (!count) continue
    await errand({ kind: "article", slug }, db)
    return slug
  }
  return null
}

const refused = () => new CommunityError("changed_meanwhile", 409)

/** The first article comes out and the plan runs. */
export const startPlan = async (db: Db = community(), now = new Date()) => {
  const settings = await planSettings(db, now)
  const waiting = waitingIn(await entriesOf(db)).map((entry) => entry.slug)
  if (!waiting.length) throw refused()
  const slug = await db.$transaction(async (tx: Db) => {
    const more = waiting.length > 1
    const { count } = await tx.blogPlanSettings.updateMany({ where: { id: ID, startedAt: null }, data: { startedAt: now, running: more, nextAt: more ? slotAfter(now, settings) : null } })
    if (!count) throw refused()
    return release(waiting, now, tx)
  })
  changed("blog")
  return slug as string
}

/** Publishes one article if its time has come, also when that time passed while the server was away. Runs every minute on every instance. */
export const publishDue = async (db: Db = community(), now = new Date()): Promise<string | null> => {
  const settings = await planSettings(db, now)
  if (!settings.running || !settings.nextAt || settings.nextAt > now) return null
  const waiting = waitingIn(await entriesOf(db)).map((entry) => entry.slug)
  const slug: string | null = await db.$transaction(async (tx: Db) => {
    const more = waiting.length > 1
    // Whoever moves the time on publishes. Everybody else finds another time and does nothing.
    const { count } = await tx.blogPlanSettings.updateMany({ where: { id: ID, running: true, nextAt: settings.nextAt }, data: { running: more, nextAt: more ? slotAfter(now, settings) : null } })
    return count ? release(waiting, now, tx) : null
  })
  if (slug) changed("blog")
  return slug
}

/** Articles of our own (blog_posts) can be dated ahead. Once they are out, our Discord server hears of them too. */
export const announceOwn = async (db: Db = community(), now = new Date()) => {
  const rows: Array<{ id: string }> = await db.blogPost.findMany({ where: { announcedAt: null, publishedAt: { lte: now, gt: new Date(now.getTime() - DAY_MS) } } })
  for (const { id } of rows) {
    await db.$transaction(async (tx: Db) => {
      const { count } = await tx.blogPost.updateMany({ where: { id, announcedAt: null }, data: { announcedAt: now } })
      if (count) await errand({ kind: "article", slug: id }, tx)
    })
  }
  if (rows.length) changed("blog")
}

// ---------------------------------------------------------------- what the team changes
export const pausePlan = async (db: Db = community()) => {
  await db.blogPlanSettings.updateMany({ where: { id: ID }, data: { running: false } })
  changed("blog")
}

/** Goes on at the planned time, or the next time the clock shows the hour. Nothing is made up for. */
export const resumePlan = async (db: Db = community(), now = new Date()) => {
  const settings = await planSettings(db, now)
  if (!settings.startedAt || !waitingIn(await entriesOf(db)).length) throw refused()
  const nextAt = settings.nextAt && settings.nextAt > now ? settings.nextAt : nextTime(now, settings)
  await db.blogPlanSettings.updateMany({ where: { id: ID, running: false }, data: { running: true, nextAt } })
  changed("blog")
}

export const setHour = async (value: unknown, db: Db = community(), now = new Date()) => {
  const hour = Number(value)
  if (typeof value !== "number" || !Number.isInteger(hour) || hour < 0 || hour > 23) throw new CommunityError("not_accepted")
  const settings = await planSettings(db, now)
  const moved = settings.nextAt && slotOn(dayOf(settings.nextAt, settings.timeZone), hour, settings.timeZone)
  const nextAt = moved && (moved > now ? moved : nextTime(now, { ...settings, hour }))
  const { count } = await db.blogPlanSettings.updateMany({ where: { id: ID, nextAt: settings.nextAt }, data: { hour, nextAt } })
  if (!count) throw refused()
  changed("blog")
}

const turn = async (slug: unknown, from: Row["state"], data: Partial<Row>, db: Db) => {
  const { count } = await db.blogPlan.updateMany({ where: { slug: clean(slug, 80), state: from }, data })
  if (!count) throw refused()
  changed("blog")
}
export const skipArticle = (slug: unknown, db: Db = community()) => turn(slug, "waiting", { state: "skipped" }, db)
export const bringBack = (slug: unknown, db: Db = community()) => turn(slug, "skipped", { state: "waiting" }, db)
/** Takes a published article off the website. Its comments stay and are there again if it comes back. */
export const takeDown = (slug: unknown, db: Db = community()) => turn(slug, "out", { state: "skipped", publishedAt: null }, db)

/** Shows an article at once, without touching the time of the next one. */
export const showNow = async (slug: unknown, db: Db = community(), now = new Date()) => {
  if (!(await planSettings(db, now)).startedAt) throw refused()
  if (!(await db.$transaction((tx: Db) => release([clean(slug, 80)], now, tx)))) throw refused()
  changed("blog")
}

/** Puts a waiting article in front of another one, or at the end without `before`. */
export const moveArticle = async (slug: unknown, before: unknown, db: Db = community()) => {
  const waiting = waitingIn(await entriesOf(db))
  const moved = waiting.find((entry) => entry.slug === slug)
  const others = waiting.filter((entry) => entry !== moved)
  const place = before == null ? others.length : others.findIndex((entry) => entry.slug === before)
  if (!moved || place < 0) throw refused()
  let last = 0
  const places = waiting.map(({ position }) => (last = Math.max(last + 1, position)))
  const changes = others.toSpliced(place, 0, moved).flatMap((entry, index) => (entry.position === places[index] ? [] : [db.blogPlan.updateMany({ where: { slug: entry.slug }, data: { position: places[index] } })]))
  await db.$transaction(changes)
  changed("blog")
}

/** Keeps a changed version for one language. Without a text the one from the files counts again. */
export const editArticle = async (slug: unknown, language: unknown, input: unknown, db: Db = community()) => {
  const entry = (await entriesOf(db)).find((one) => one.slug === slug)
  const code = ARTICLE_LANGUAGES.find((one) => one === language)
  if (!entry || !code) throw new CommunityError("not_found", 404)
  const edited: Edited = { ...entry.edited }
  delete edited[code]
  if (input) {
    const fields = input as Record<string, unknown>
    const line = (value: unknown) => clean(value, 1000).replace(/\s+/g, " ")
    // clean() would also take tabs out of code.
    const text: ArticleText = { title: line(fields.title), excerpt: line(fields.excerpt), content: typeof fields.content === "string" ? fields.content.replaceAll("\u0000", "").replaceAll("\r\n", "\n").trim() : "" }
    if (!text.title || !text.excerpt || !text.content) throw new CommunityError("empty")
    if (text.title.length > TITLE_LIMIT || text.excerpt.length > EXCERPT_LIMIT || text.content.length > 100_000) throw new CommunityError("too_long")
    if (JSON.stringify(text) !== JSON.stringify(entry.article.texts[code])) edited[code] = text
  }
  await db.blogPlan.updateMany({ where: { slug: entry.slug }, data: { edited } })
  changed("blog")
}

// ---------------------------------------------------------------- the team area
export const planForTeam = async (db: Db = community(), now = new Date()) => {
  const settings = await planSettings(db, now)
  const entries = await entriesOf(db)
  const { running, hour, everyDays } = settings
  const planned = plannedTimes(settings, entries)
  const articles = entries.map((entry) => {
    const { category, author, long, needs } = entry.article
    return {
      slug: entry.slug,
      state: entry.state,
      titles: { de: textOf(entry, "de").title, en: textOf(entry, "en").title },
      category,
      author,
      long,
      needs,
      edited: ARTICLE_LANGUAGES.filter((language) => entry.edited?.[language]),
      views: entry.views,
      /** Out since, or expected on. */
      at: (entry.publishedAt ?? planned.get(entry.slug))?.toISOString() ?? null,
    }
  })
  const state = !settings.startedAt ? "new" : !waitingIn(entries).length ? "done" : running ? "running" : "paused"
  return { state: state as "new" | "running" | "paused" | "done", hour, everyDays, articles }
}
export type TeamPlan = Awaited<ReturnType<typeof planForTeam>>

export const textsForTeam = async (slug: unknown, db: Db = community()) => {
  const entry = (await entriesOf(db)).find((one) => one.slug === slug)
  if (!entry) throw new CommunityError("not_found", 404)
  return { texts: { de: textOf(entry, "de"), en: textOf(entry, "en") } }
}
export type TeamTexts = Awaited<ReturnType<typeof textsForTeam>>["texts"]
