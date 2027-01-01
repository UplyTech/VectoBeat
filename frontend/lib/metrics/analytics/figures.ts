/** Numbers of the website and the blog. */
import { format } from "date-fns"
import type { ForumStats } from "@/lib/db"
import type { BaseMetrics } from "../types"
import { shortNumber } from "../format"

export const summaryCardsOf = (traffic: BaseMetrics["traffic"], totals: BaseMetrics["totals"], forumStats: ForumStats) => {
  return [
    {
      label: "Site Views (30d)",
      value: shortNumber(traffic.totalViews),
      change: `${shortNumber(traffic.last24hViews)} last 24h`,
      detail: `${shortNumber(traffic.uniquePaths)} unique routes`,
    },
    {
      label: "Unique Visitors (30d)",
      value: shortNumber(traffic.uniqueVisitors),
      change: `${shortNumber(traffic.last24hVisitors)} last 24h`,
      detail: "Hashed IP totals",
    },
    {
      label: "Blog Articles",
      value: totals.totalPosts.toString(),
      change: `${totals.featuredPosts} featured`,
      detail: "Published guides & updates",
    },
    {
      label: "Blog Views",
      value: shortNumber(totals.totalViews),
      change: totals.latestPublishedAt ? `Updated ${format(new Date(totals.latestPublishedAt), "MMM dd")}` : "Awaiting publish",
      detail: "All-time reads",
    },
    {
      label: "Active Servers",
      value: shortNumber(totals.serverCount),
      change: totals.activeUsers ? `${shortNumber(totals.activeUsers)} listeners` : "Bot telemetry pending",
      detail: "Reported servers",
    },
    {
      label: "Commands Processed",
      value: shortNumber(totals.commandsTotal),
      change: totals.commandsTotal ? "Lifetime slash/button events" : "No telemetry yet",
      detail: totals.commandsTotal ? "DB-backed counter" : "Usage API pending",
    },
    {
      label: "Streams Processed",
      value: shortNumber(totals.totalStreams),
      change: totals.totalStreams ? "Live bot telemetry" : "No data yet",
      detail: "Playback events",
    },
    {
      label: "Forum Threads",
      value: shortNumber(forumStats.threads),
      change: `${shortNumber(forumStats.posts24h)} posts last 24h`,
      detail: `${forumStats.categories} categories · ${forumStats.events24h} events`,
    },
  ]
}

export const performanceMetricsOf = (traffic: BaseMetrics["traffic"], uptimePercentAnalytics: number, forumStats: ForumStats) => {
  return [
    {
      metric: "Page Views (24h)",
      value: shortNumber(traffic.last24hViews),
      detail: "Recorded via SiteAnalytics tracker",
    },
    {
      metric: "Visitors (24h)",
      value: shortNumber(traffic.last24hVisitors),
      detail: "Distinct hashed IPs",
    },
    {
      metric: "Tracked Routes",
      value: shortNumber(traffic.uniquePaths),
      detail: "Unique paths seen in the last 30 days",
    },
    {
      metric: "Top Route",
      value: traffic.topPages?.[0]?.path ?? "/",
      detail: "Most visited path (lifetime)",
    },
    {
      metric: "Bot Uptime",
      value: `${uptimePercentAnalytics.toFixed(2)}%`,
      detail: uptimePercentAnalytics ? "Live bot telemetry" : "No telemetry yet",
    },
    {
      metric: "Forum Events (24h)",
      value: shortNumber(forumStats.events24h),
      detail: `${forumStats.threads24h} threads · ${forumStats.posts24h} posts`,
    },
  ]
}
