import { community, type Db } from "@/lib/community/core"
import { errand } from "@/lib/community/outbox"
import { changed } from "@/lib/site-cache"
import { planSettings, slotAfter, DAY_MS } from "./plan-times"
import { waitingIn, entriesOf, refused, ID, release } from "./plan-entries"

export { dayOf, addDays, slotOn, planSettings } from "./plan-times"
export type { PlanSettings } from "./plan-times"
export { entriesOf, textOf, plannedTimes } from "./plan-entries"
export type { Row } from "./plan-entries"
export * from "./plan-team"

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
