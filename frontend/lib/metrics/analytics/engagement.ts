/** Averages and numbers of the bot. */
import type { BotMetricHistoryEntry, ForumStats } from "@/lib/db"
import type { BaseMetrics } from "../types"
import { shortNumber } from "../format"

export const engagementMetricsOf = (totals: BaseMetrics["totals"], streamsData: { label: string; views: number; visitors: number }[], userGrowthData: { label: string; views: number; visitors: number }[], latestBotSnapshot: BotMetricHistoryEntry | undefined, forumStats: ForumStats) => {
  const avgViewsPerPost = totals.totalPosts ? totals.totalViews / Math.max(totals.totalPosts, 1) : 0
  const latestDaily = streamsData.at(-1)
  const latestMonthly = userGrowthData.at(-1)
  const avgStreamsPerGuild = latestBotSnapshot && latestBotSnapshot.guildCount
    ? (latestBotSnapshot.totalStreams / Math.max(latestBotSnapshot.guildCount, 1)).toFixed(1)
    : totals.totalStreams && totals.serverCount
      ? (totals.totalStreams / Math.max(totals.serverCount, 1)).toFixed(1)
      : "0"
  const engagementMetrics = [
    {
      metric: "Avg Blog Views/Post",
      value: avgViewsPerPost ? avgViewsPerPost.toFixed(1) : "0",
      detail: "All-time article reach",
    },
    {
      metric: "Daily Page Views",
      value: latestDaily ? shortNumber(Number(latestDaily.views)) : "0",
      detail: latestDaily ? latestDaily.label : "No data recorded",
    },
    {
      metric: "Monthly Visitors",
      value: latestMonthly ? shortNumber(Number(latestMonthly.visitors)) : "0",
      detail: latestMonthly ? latestMonthly.label : "No data recorded",
    },
    {
      metric: "Streams per server",
      value: avgStreamsPerGuild,
      detail: latestBotSnapshot ? "Last snapshot" : "Average lifetime",
    },
    {
      metric: "Avg Response",
      value: totals.responseTimeMs ? `${Math.round(totals.responseTimeMs)}ms` : "n/a",
      detail: totals.responseTimeMs ? "Bot latency" : "No telemetry yet",
    },
    {
      metric: "Active Posters (24h)",
      value: shortNumber(forumStats.activePosters24h),
      detail: forumStats.lastEventAt ? `Last event ${new Date(forumStats.lastEventAt).toLocaleString()}` : "No activity",
    },
  ]
  return engagementMetrics
}

export const botSummaryOf = (latestBotSnapshot: BotMetricHistoryEntry | undefined, totals: BaseMetrics["totals"]) => {
  return [
    {
      label: "Servers online",
      value: shortNumber(latestBotSnapshot?.guildCount ?? totals.serverCount),
      detail: "Reported via bot telemetry",
    },
    {
      label: "Active Listeners",
      value: shortNumber(latestBotSnapshot?.activeListeners ?? totals.activeUsers),
      detail: "Across all shards",
    },
    {
      label: "Voice Connections",
      value: shortNumber(latestBotSnapshot?.voiceConnections ?? 0),
      detail: "Live channel links",
    },
    {
      label: "Commands (24h)",
      value: shortNumber(latestBotSnapshot?.commands24h ?? 0),
      detail: "Slash + button executions",
    },
    {
      label: "Incidents (24h)",
      value: shortNumber(latestBotSnapshot?.incidents24h ?? 0),
      detail: "Auto-escalated events",
    },
    {
      label: "Avg Response",
      value: typeof latestBotSnapshot?.avgResponseMs === "number" && Number.isFinite(latestBotSnapshot.avgResponseMs)
        ? `${latestBotSnapshot.avgResponseMs}ms`
        : totals.responseTimeMs
          ? `${Math.round(totals.responseTimeMs)}ms`
          : "n/a",
      detail: "Shard latency",
    },
  ]
}
