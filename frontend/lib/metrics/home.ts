/** Numbers of the home page. */
import type { BotMetricHistoryEntry } from "../db"
import type { BaseMetrics, HomeMetrics, SummaryStat } from "./types"
import { computeUptimeAvailability, getMonthBuckets } from "./months"
import { shortNumber } from "./format"

export const buildHomeStats = (base: BaseMetrics, history: BotMetricHistoryEntry[] = []): HomeMetrics => {
  const { totals, traffic } = base
  const uptimePercent = history.length ? computeUptimeAvailability(history) : totals.uptimePercent || (totals.uptimeSeconds > 0 ? 100 : 0)
  const uptimeLabel = uptimePercent > 0 ? `${uptimePercent.toFixed(2)}%` : "0%"
  const avgResponseLabel = totals.responseTimeMs ? `${Math.round(totals.responseTimeMs)}ms` : "0ms"
  const blogBuckets = getMonthBuckets(base.posts)
  const latestBlogBucket = blogBuckets.at(-1)

  const stats: SummaryStat[] = [
    {
      label: "Blog Posts",
      value: totals.totalPosts.toString(),
      change: `${totals.featuredPosts} featured · ${latestBlogBucket?.posts ?? 0} last month`,
    },
    {
      label: "Blog Views",
      value: shortNumber(totals.totalViews),
      change: totals.totalPosts
        ? `${shortNumber(Math.max(Math.round(totals.totalViews / Math.max(totals.totalPosts, 1)), 1))} avg/post`
        : "No articles yet",
    },
    {
      label: "Site Views (30d)",
      value: shortNumber(traffic.totalViews),
      change: `${shortNumber(traffic.last24hViews)} last 24h`,
    },
    {
      label: "Active Servers",
      value: shortNumber(totals.serverCount),
      change: totals.serverCount ? "Bot telemetry" : "No telemetry",
    },
    {
      label: "Active Listeners",
      value: shortNumber(totals.activeUsers),
      change: totals.activeUsers ? "Bot telemetry" : "No telemetry",
    },
    {
      label: "Commands Executed",
      value: shortNumber(totals.commandsTotal),
      change: totals.commandsTotal ? "Lifetime slash/button events" : "No telemetry",
    },
    {
      label: "Streams Processed",
      value: shortNumber(totals.totalStreams),
      change: totals.totalStreams ? "Playback telemetry" : "No telemetry",
    },
    {
      label: "Uptime",
      value: uptimeLabel,
      change: totals.responseTimeMs ? `Latency ${avgResponseLabel}` : "No telemetry",
    },
  ]

  return {
    stats,
    totals: {
      totalViews: totals.totalViews,
      totalPosts: totals.totalPosts,
      featuredPosts: totals.featuredPosts,
      latestPublishedAt: totals.latestPublishedAt,
      serverCount: totals.serverCount,
      activeUsers: totals.activeUsers,
      totalStreams: totals.totalStreams,
      commandsTotal: totals.commandsTotal,
      uptimeValue: uptimePercent,
      uptimeLabel,
      responseTimeMs: totals.responseTimeMs,
      voiceConnections: totals.voiceConnections,
    },
    updatedAt: new Date().toISOString(),
  }
}
