/** Numbers of one server. */
import { TINTS } from "@/lib/tints"
import type { AnalyticsOverview } from "@/lib/metrics"
import type { QueueSnapshot } from "@/types/queue-sync"

export const buildGuildAnalytics = (guildId: string, snapshot: QueueSnapshot | null): AnalyticsOverview & {
  __guildId: string
} => {
  const queueLength = snapshot?.queue?.length ?? 0
  const nowPlaying = snapshot?.nowPlaying
  const updatedAt = snapshot?.updatedAt ?? new Date().toISOString()
  const sourceCounts = new Map<string, number>()
  snapshot?.queue?.forEach((track) => {
    const key = (track.source || "unknown").toLowerCase()
    sourceCounts.set(key, (sourceCounts.get(key) ?? 0) + 1)
  })
  const summaryCards = [
    {
      label: "Current Queue",
      value: queueLength === 1 ? "1 song" : `${queueLength} songs`,
      change: "",
      detail: snapshot ? `Last update ${new Date(updatedAt).toLocaleTimeString()}` : "No recent data",
    },
    {
      label: "Now Playing",
      value: nowPlaying ? nowPlaying.title : "Idle",
      change: "",
      detail: nowPlaying ? nowPlaying.author : "Queue awaiting tracks",
    },
  ]

  return {
    __guildId: guildId,
    activeVoiceConnections: [],
    summaryCards,
    userGrowthData: [],
    streamsData: [
      { label: "Queue", value: queueLength },
      { label: "Now Playing", value: nowPlaying ? 1 : 0 },
    ],
    sourceDistribution: Array.from(sourceCounts.entries()).map(([key, value], index) => ({
      name: key.toUpperCase(),
      value,
      color: TINTS[index % TINTS.length],
    })),
    geoDistribution: [],
    topPages: [],
    referrerHosts: [],
    referrerPaths: [],
    botSummary: [
      { label: "Guild ID", value: guildId, detail: "" },
      { label: "Queue Updated", value: new Date(updatedAt).toLocaleString(), detail: "" },
    ],
    botHistory: [
      {
        recordedAt: updatedAt,
        guildCount: 1,
        activeListeners: nowPlaying ? 1 : 0,
        totalStreams: queueLength,
        avgResponseMs: 0,
      },
    ],
    performanceMetrics: [
      { metric: "Queue Length", value: `${queueLength}`, detail: "Tracks awaiting playback" },
      {
        metric: "Now Playing",
        value: nowPlaying ? nowPlaying.title : "Idle",
        detail: nowPlaying ? nowPlaying.author : "No active track",
      },
    ],
    engagementMetrics: [
      { metric: "Queue Updates", value: snapshot ? "Live" : "Waiting", detail: "Based on bot telemetry" },
    ],
    pageViews24h: queueLength,
    uniqueVisitors24h: queueLength,
    forumStats: {
      categories: 0,
      threads: 0,
      posts: 0,
      events24h: 0,
      posts24h: 0,
      threads24h: 0,
      activePosters24h: 0,
      lastEventAt: null,
      topCategories: [],
    },
    forumEvents: [],
    updatedAt,
  }
}
