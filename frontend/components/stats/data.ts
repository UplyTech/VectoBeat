import type { Words } from "@/lib/i18n/translate"
import type { AnalyticsOverview } from "@/lib/metrics"
import { LINKS, type SiteLink } from "@/lib/site-links"

export type BotMeasure = "music" | "servers" | "response"
export type BotPoint = { at: number; value: number }
export type VisitPoint = { date: string; views: number; visitors: number }
export type PageCount = { href: string; label: Words; views: number }

const START: SiteLink = { href: "/", label: { en: "Start page", de: "Startseite" } }
const HIDDEN = new Set([LINKS.panel.href, LINKS.account.href])
const PAGES = [START, ...(Object.values(LINKS) as SiteLink[]).filter((link) => link.href.startsWith("/") && !link.legal && !HIDDEN.has(link.href))]

/** Public pages by their name in the menu. Articles and threads count for their section. The rest has no name and is left out. */
export const readPages = (rows: AnalyticsOverview["topPages"] = []): PageCount[] => {
  const pages = new Map<string, PageCount>()
  for (const { path, views } of rows) {
    const clean = path.replace(/[?#].*$/, "").replace(/(.)\/+$/, "$1")
    const page = PAGES.find((entry) => entry.href === clean) ?? PAGES.find((entry) => entry.href !== "/" && clean.startsWith(`${entry.href}/`))
    if (!page || !(views > 0)) continue
    const known = pages.get(page.href)
    if (known) known.views += views
    else pages.set(page.href, { href: page.href, label: page.label, views })
  }
  return [...pages.values()].sort((a, b) => b.views - a.views)
}

/** Everything the page does not show is removed before it reaches the browser: people, servers, where visitors came from. */
export const forVisitors = (data: AnalyticsOverview): AnalyticsOverview => {
  const voice = data.activeVoiceConnections ?? []
  return {
    ...data,
    voiceConnectionSummary: data.voiceConnectionSummary ?? { channels: voice.length, listeners: voice.reduce((sum, entry) => sum + (entry.listeners || 0), 0) },
    activeVoiceConnections: [],
    topPages: readPages(data.topPages).map(({ href, views }) => ({ path: href, views })),
    sourceDistribution: [],
    geoDistribution: [],
    referrerHosts: [],
    referrerPaths: [],
    forumEvents: [],
    performanceMetrics: (data.performanceMetrics ?? []).filter((entry) => entry.metric === "Bot Uptime"),
  }
}

export type BotNow = { servers: number; listeners: number; responseMs: number; uptimePercent: number; measuredAt: number | null }

export const readBot = (data: AnalyticsOverview): BotNow => {
  const latest = data.botHistory?.at(-1)
  return {
    servers: latest?.guildCount ?? 0,
    listeners: data.voiceConnectionSummary?.listeners ?? 0,
    responseMs: Math.round(latest?.avgResponseMs ?? 0),
    uptimePercent: Number.parseFloat(data.performanceMetrics?.find((entry) => entry.metric === "Bot Uptime")?.value ?? "") || 0,
    measuredAt: latest ? new Date(latest.recordedAt).getTime() : null,
  }
}

// `activeListeners` in the history is the bot's `activePlayers`: servers with music running, not people.
const FIELD = { music: "activeListeners", servers: "guildCount", response: "avgResponseMs" } as const

/** Samples of one measure. Empty if there is nothing to see. A server count or response time of 0 means "not measured". */
export const readSamples = (history: AnalyticsOverview["botHistory"] = [], measure: BotMeasure): BotPoint[] => {
  const points = history.map((entry) => ({ at: new Date(entry.recordedAt).getTime(), value: entry[FIELD[measure]] })).filter((point) => Number.isFinite(point.at) && Number.isFinite(point.value))
  const seen = points.filter((point) => point.value > 0)
  if (measure !== "music") return seen.length >= 3 ? seen : []
  return seen.length > 0 && points.length >= 3 ? points : []
}

const MINUTE = 60_000
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440, 2880, 10_080, 43_200].map((minutes) => minutes * MINUTE)

/** At most five round times (17:00, 17:30, …) between the first and the last sample. */
export const timeTicks = (from: number, to: number, offset = new Date(to).getTimezoneOffset() * MINUTE) => {
  const step = STEPS.find((size) => (to - from) / size <= 5) ?? (to - from) / 5
  const ticks: number[] = []
  for (let tick = Math.ceil((from - offset) / step) * step + offset; tick <= to && ticks.length < 6; tick += step) ticks.push(tick)
  return ticks
}

/** Round values from 0 to just above the highest one: 0, 5,000, 10,000, 15,000. Whole numbers only. */
export const valueTicks = (highest: number) => {
  const size = 10 ** Math.floor(Math.log10(Math.max(1, highest)))
  const step = Math.max(1, [0.2, 0.5, 1, 2, 5].map((factor) => factor * size).find((candidate) => highest / candidate <= 4) ?? size)
  return Array.from({ length: Math.max(1, Math.ceil(highest / step)) + 1 }, (_, i) => Math.round(i * step))
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const iso = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)

/** The feed labels its rows "Dec 2026" and "Dec 24". This turns them back into dates and adds the days without a visit. */
export const readVisits = (rows: AnalyticsOverview["streamsData"] = [], per: "month" | "day", updatedAt: string): VisitPoint[] => {
  const now = new Date(updatedAt)
  const points = new Map<string, VisitPoint>()
  for (const row of rows) {
    const [name, number] = String(row.label).split(" ")
    const month = MONTHS.indexOf(name)
    if (month < 0 || !Number(number)) continue
    // One day of slack: the server may already be in tomorrow's time zone.
    const lastYear = Date.UTC(now.getUTCFullYear(), month, Number(number)) > now.getTime() + 86_400_000
    const date = per === "month" ? iso(Number(number), month, 1) : iso(now.getUTCFullYear() - (lastYear ? 1 : 0), month, Number(number))
    points.set(date, { date, views: Number(row.views) || 0, visitors: Number(row.visitors) || 0 })
  }
  const dates = [...points.keys()].sort()
  if (dates.length === 0) return []
  const filled: VisitPoint[] = []
  const cursor = new Date(dates[0])
  while (cursor.toISOString().slice(0, 10) <= dates[dates.length - 1]) {
    const date = cursor.toISOString().slice(0, 10)
    filled.push(points.get(date) ?? { date, views: 0, visitors: 0 })
    if (per === "month") cursor.setUTCMonth(cursor.getUTCMonth() + 1)
    else cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return filled.some((point) => point.views > 0) ? filled : []
}

/** Two months or two days make a chart, less is only a number. */
export const hasVisitChart = (data: AnalyticsOverview) => readVisits(data.userGrowthData, "month", data.updatedAt).length > 1 || readVisits(data.streamsData, "day", data.updatedAt).length > 1

/** False if neither bot, website nor forum has a single number, for example without a database. */
export const hasNumbers = (data: AnalyticsOverview) =>
  readBot(data).servers > 0 || readVisits(data.userGrowthData, "month", data.updatedAt).length > 0 || (data.forumStats?.posts ?? 0) > 0
