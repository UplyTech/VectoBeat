/** What the team sees and changes. */
import { clean, community, CommunityError, type Db } from "@/lib/community/core"
import { changed } from "@/lib/site-cache"
import { ARTICLE_LANGUAGES, EXCERPT_LIMIT, TITLE_LIMIT, type ArticleText } from "./articles"
import { ID, waitingIn, entriesOf, refused, release, plannedTimes, textOf, type Row, type Edited } from "./plan-entries"
import { planSettings, nextTime, slotOn, dayOf } from "./plan-times"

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
