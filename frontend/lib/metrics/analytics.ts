/** Numbers of the statistics page. */
import { format } from "date-fns"
import type { BotMetricHistoryEntry } from "../db"
import type { BaseMetrics, AnalyticsOverview } from "./types"
import { palette } from "./format"
import { computeUptimeAvailability } from "./months"
import { referrersOf } from "./analytics/referrers"
import { summaryCardsOf, performanceMetricsOf } from "./analytics/figures"
import { engagementMetricsOf, botSummaryOf } from "./analytics/engagement"

export const generateAnalytics = (base: BaseMetrics, botHistory: BotMetricHistoryEntry[]): AnalyticsOverview => {
  const { totals, traffic } = base
  const userGrowthData = traffic.monthlySeries.map((bucket) => ({
    label: format(new Date(bucket.date), "MMM yyyy"),
    views: bucket.views,
    visitors: bucket.visitors ?? 0,
  }))

  const streamsData = traffic.dailySeries.map((bucket) => ({
    label: format(new Date(bucket.date), "MMM dd"),
    views: bucket.views,
    visitors: bucket.visitors ?? 0,
  }))

  const sourceDistribution = traffic.topPages.map((entry, index) => ({
    name: entry.path || "/",
    value: entry.views,
    color: palette[index % palette.length],
  }))

  const { referrerHosts, referrerPaths }: { referrerHosts: { host: string; views: number }[]; referrerPaths: { host: string; path: string; views: number }[] } = referrersOf(traffic)

  const forumStats = base.forumStats
  const forumEvents = base.forumEvents

  const summaryCards: AnalyticsOverview["summaryCards"] = summaryCardsOf(traffic, totals, forumStats)

  const uptimePercentAnalytics = botHistory.length
    ? computeUptimeAvailability(botHistory)
    : totals.uptimePercent || (totals.uptimeSeconds > 0 ? 100 : 0)

  const performanceMetrics = performanceMetricsOf(traffic, uptimePercentAnalytics, forumStats)

  const latestBotSnapshot = botHistory.at(-1)
  const engagementMetrics = engagementMetricsOf(totals, streamsData, userGrowthData, latestBotSnapshot, forumStats)

  const botSummary = botSummaryOf(latestBotSnapshot, totals)

  const botHistorySeries = botHistory.map((entry) => ({
    recordedAt: entry.recordedAt,
    guildCount: entry.guildCount,
    activeListeners: entry.activeListeners,
    totalStreams: entry.totalStreams,
    avgResponseMs: entry.avgResponseMs,
  }))

  return {
    summaryCards,
    userGrowthData,
    streamsData,
    sourceDistribution,
    referrerHosts,
    referrerPaths,
    performanceMetrics,
    geoDistribution: traffic.geo.map((entry) => ({ name: entry.country, value: entry.views })),
    topPages: traffic.topPages,
    pageViews24h: traffic.last24hViews,
    uniqueVisitors24h: traffic.last24hVisitors,
    engagementMetrics,
    botSummary,
    botHistory: botHistorySeries,
    activeVoiceConnections: base.activeVoiceConnections,
    forumStats,
    forumEvents,
    updatedAt: new Date().toISOString(),
  }
}
