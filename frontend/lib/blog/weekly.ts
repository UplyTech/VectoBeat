import type { UiLanguage } from "@/lib/i18n/languages"
import { community, type Db } from "@/lib/community/core"
import { sendWeeklyArticles } from "@/lib/email-notifications"
import { logError } from "@/lib/utils/error-handling"
import { addDays, announceOwn, dayOf, planSettings, publishDue, slotOn } from "./plan"
import { loadArticles, type PublicArticle } from "./public"

const FRIDAY = 5
const HOUR = 17

/** The last Friday, 17:00, that is not in the future. */
export const lastMailTime = (now: Date, timeZone: string) => {
  const day = dayOf(now, timeZone)
  const friday = addDays(day, -((new Date(day).getUTCDay() - FRIDAY + 7) % 7))
  const at = slotOn(friday, HOUR, timeZone)
  return at <= now ? at : slotOn(addDays(friday, -7), HOUR, timeZone)
}

/**
 * One mail a week with everything that came out since the last one, no mail when there was nothing.
 * The mark is set before sending: a restart in between can cost somebody a mail, but nobody gets it twice.
 */
export const sendWeekly = async (db: Db = community(), now = new Date(), send: typeof sendWeeklyArticles = sendWeeklyArticles) => {
  const { mailedUntil, timeZone } = await planSettings(db, now)
  if (mailedUntil >= lastMailTime(now, timeZone)) return null
  const since = mailedUntil.toISOString()
  const news = async (language: UiLanguage): Promise<PublicArticle[]> => (await loadArticles(language, db, now)).filter((article) => article.publishedAt > since && article.publishedAt <= now.toISOString()).reverse()
  const articles = { de: await news("de"), en: await news("en") }
  const { count } = await db.blogPlanSettings.updateMany({ where: { mailedUntil }, data: { mailedUntil: now } })
  if (!count || !articles.en.length) return null
  const { subject, targeted, delivered } = await send(articles)
  if (targeted) await db.newsletterCampaign.create({ data: { subject, body: articles.de.map((article) => article.title).join("\n"), sentBy: null, sentAt: now, recipientCount: targeted } })
  return { targeted, delivered }
}

let busy = false
/** Every minute: the next article of the plan, own articles that were dated ahead, and on Fridays the mail. */
export const startBlogPlan = (intervalMs = 60_000) => {
  const run = async () => {
    // Sending the mail can take longer than a minute.
    if (busy) return
    busy = true
    for (const work of [publishDue, announceOwn, sendWeekly]) await work().catch((error: unknown) => logError("[VectoBeat] Blog plan failed:", error))
    busy = false
  }
  void run()
  const timer = setInterval(() => void run(), intervalMs)
  ;(timer as { unref?: () => void }).unref?.()
  return () => clearInterval(timer)
}
