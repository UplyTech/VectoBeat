/** Collects the numbers from database and bot. */
import {
  getBlogPosts,
  getSiteTrafficSummary,
  recordBotMetricSnapshot,
  getBotMetricHistory,
  getForumStats,
  listForumEvents,
  getBotUsageTotals,
  type BotMetricHistoryEntry,
} from "../db"
import { publicArticles } from "../blog/public"
import { getBotStatus } from "../bot-status"
import type { BaseMetrics } from "./types"
import { normalizeNumber } from "./format"
import { resolveArrayCount, listenersOf, dayOfBot } from "./base/live"

export const buildBaseMetrics = async (): Promise<BaseMetrics> => {
  const [postsResult, botStatusResult, trafficResult, forumStatsResult, forumEventsResult, usageTotalsResult] = await Promise.allSettled([
    Promise.all([getBlogPosts(), publicArticles("en")]).then(([own, all]) => [...own, ...all.filter((article) => article.source === "plan").map((article) => ({ ...article, featured: false }))]),
    getBotStatus(),
    getSiteTrafficSummary(),
    getForumStats(),
    listForumEvents(100), // full span so Recent Forum Events always have data
    getBotUsageTotals(),
  ])
  const posts = postsResult.status === "fulfilled" ? postsResult.value : []
  const botStatus = botStatusResult.status === "fulfilled" ? botStatusResult.value : null
  const traffic =
    trafficResult.status === "fulfilled"
      ? trafficResult.value
      : {
        totalViews: 0,
        uniquePaths: 0,
        uniqueVisitors: 0,
        last24hViews: 0,
        last24hVisitors: 0,
        topPages: [],
        referrers: [],
        referrerHosts: [],
        referrerPaths: [],
        geo: [],
        dailySeries: [],
        monthlySeries: [],
      }
  const forumStats =
    forumStatsResult.status === "fulfilled"
      ? forumStatsResult.value
      : {
        categories: 0,
        threads: 0,
        posts: 0,
        events24h: 0,
        posts24h: 0,
        threads24h: 0,
        activePosters24h: 0,
        lastEventAt: null,
        topCategories: [],
      }
  const forumEvents = forumEventsResult.status === "fulfilled" ? forumEventsResult.value : []
  let fallbackSnapshot: BotMetricHistoryEntry | null = null
  if (!botStatus) {
    const history = await getBotMetricHistory(1)
    fallbackSnapshot = history.at(-1) ?? null
  }
  const usageTotals =
    usageTotalsResult.status === "fulfilled"
      ? usageTotalsResult.value
      : { totalStreams: 0, commandsTotal: 0, incidentsTotal: 0, updatedAt: null }
  const totalViews = posts.reduce((sum, post) => sum + (post.views ?? 0), 0)
  const featuredPosts = posts.filter((post) => post.featured).length
  const totalPosts = posts.length
  const latestPublishedAt =
    posts.length > 0 ? posts.reduce((latest, post) => (post.publishedAt > latest ? post.publishedAt : latest), posts[0].publishedAt) : null

  const serverCount = normalizeNumber(
    typeof botStatus?.guildCount === "number"
      ? botStatus.guildCount
      : resolveArrayCount((botStatus as { guilds?: unknown[]; servers?: unknown[] }) ?? {}) ??
      fallbackSnapshot?.guildCount ??
      0,
  )
  const { listenerDetail, rawCurrentListeners, activeUsers } = listenersOf(botStatus, fallbackSnapshot)

  const totalStreams =
    typeof usageTotals.totalStreams === "number"
      ? usageTotals.totalStreams
      : normalizeNumber(
        botStatus?.totalStreams ?? botStatus?.streams ?? botStatus?.streamCount ?? fallbackSnapshot?.totalStreams,
      )
  const commandsTotal = normalizeNumber(usageTotals.commandsTotal ?? 0)
  const incidentsTotal = normalizeNumber(usageTotals.incidentsTotal ?? 0)
  const uptimeSeconds = normalizeNumber(botStatus?.uptimeSeconds ?? botStatus?.uptime ?? fallbackSnapshot?.uptimePercent)
  const uptimePercentTelemetry = normalizeNumber(
    botStatus?.uptimePercent ?? botStatus?.uptimePercentage ?? botStatus?.uptime_percent,
  )
  const uptimePercentBase =
    uptimePercentTelemetry ||
    (uptimeSeconds > 0 ? Math.min(100, Math.max((uptimeSeconds / 86_400) * 100, 0)) : 0)
  const responseTimeMs = normalizeNumber(
    botStatus?.latency ??
    botStatus?.averageLatency ??
    (botStatus as { latencyMs?: number })?.latencyMs ??
    fallbackSnapshot?.avgResponseMs,
  )
  const voiceConnections = normalizeNumber(
    (botStatus as { voiceConnections?: number; activeVoice?: number; connectedVoiceChannels?: number })?.voiceConnections ??
    (botStatus as { activeVoice?: number })?.activeVoice ??
    (botStatus as { connectedVoiceChannels?: number })?.connectedVoiceChannels ??
    fallbackSnapshot?.voiceConnections ??
    0,
  )

  if (botStatus) void recordBotMetricSnapshot({
    guildCount: serverCount,
    activeListeners: rawCurrentListeners,
    totalStreams,
    uptimePercent: uptimePercentBase,
    avgResponseMs: Math.round(responseTimeMs),
    voiceConnections,
    ...dayOfBot(botStatus),
  })

  return {
    posts,
    totals: {
      totalViews,
      totalPosts,
      featuredPosts,
      latestPublishedAt,
      serverCount,
      activeUsers,
      totalStreams,
      commandsTotal,
      incidentsTotal,
      uptimeSeconds,
      uptimePercent: uptimePercentBase,
      responseTimeMs,
      voiceConnections,
    },
    traffic,
    activeVoiceConnections: listenerDetail,
    forumStats,
    forumEvents,
  }
}
