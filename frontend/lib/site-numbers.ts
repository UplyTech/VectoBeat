import { forVisitors } from "@/components/stats/data"
import { getBotStatus } from "./bot-status"
import { getAnalyticsOverview, getHomeMetrics, toPublicAnalytics, toPublicHomeMetrics, type AnalyticsOverview, type HomeMetrics } from "./metrics"

/** The numbers on the website: measured once an hour, the same for every visitor until then. */
export type SiteNumbers = { home: HomeMetrics; stats: AnalyticsOverview; online: boolean; measuredAt: number }

export const NUMBERS_EVERY = 3_600_000
/** After a failed measurement the next one is not a whole hour away. */
const RETRY_AFTER = 60_000
const BOT_EVERY = 5 * 60_000

type Deps = { measure?: () => Promise<Omit<SiteNumbers, "measuredAt">>; now?: () => number }

const measureNow = async () => {
  const [home, analytics, status] = await Promise.all([getHomeMetrics(), getAnalyticsOverview(), getBotStatus().catch(() => null)])
  return { home: toPublicHomeMetrics(home), stats: forVisitors(toPublicAnalytics(analytics)), online: Boolean(status) }
}

export const createSiteNumbers = ({ measure = measureNow, now = Date.now }: Deps = {}) => {
  let kept: SiteNumbers | null = null
  let nextTry = 0
  let running: Promise<SiteNumbers | null> | null = null

  const refresh = () =>
    (running ??= measure()
      .then((value) => (kept = { ...value, measuredAt: now() }))
      .catch((error) => {
        console.error("[VectoBeat] Could not measure the numbers:", error)
        nextTry = now() + RETRY_AFTER
        return kept
      })
      .finally(() => {
        running = null
      }))

  const read = async (): Promise<SiteNumbers | null> => {
    const old = kept
    if (old && (now() - old.measuredAt < NUMBERS_EVERY || now() < nextTry)) return old
    return !old && now() < nextTry ? null : refresh()
  }
  return { read, refresh }
}

// Next.js bundles pages and instrumentation separately, so the one copy lives on globalThis.
const shared = globalThis as typeof globalThis & { vectobeatNumbers?: ReturnType<typeof createSiteNumbers> }
const numbers = (shared.vectobeatNumbers ??= createSiteNumbers())
export const getSiteNumbers = numbers.read

/**
 * Measures the bot every five minutes, whether or not somebody looks at the page.
 * Without that, uptime and "last outage" would only know the moments with visitors.
 */
export const startMeasuring = () => {
  const everyFewMinutes = setInterval(() => void getHomeMetrics().catch(() => undefined), BOT_EVERY)
  const everyHour = setInterval(() => void numbers.refresh(), NUMBERS_EVERY)
  for (const timer of [everyFewMinutes, everyHour]) timer.unref?.()
  void numbers.refresh()
}
