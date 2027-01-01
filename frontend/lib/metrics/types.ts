/** Numbers of the website. */
import { getSiteTrafficSummary, getForumStats, listForumEvents, type BlogPost, type ForumStats, type ForumEventRecord } from "../db"

export type CountedPost = Pick<BlogPost, "views" | "publishedAt" | "featured">

type BaseTotals = {
  totalViews: number
  totalPosts: number
  featuredPosts: number
  latestPublishedAt: string | null
  serverCount: number
  activeUsers: number
  totalStreams: number
  commandsTotal: number
  incidentsTotal: number
  uptimeSeconds: number
  uptimePercent: number
  responseTimeMs: number
  voiceConnections: number
}

export type BaseMetrics = {
  posts: CountedPost[]
  totals: BaseTotals
  traffic: Awaited<ReturnType<typeof getSiteTrafficSummary>>
  activeVoiceConnections: Array<{ guildId: string; guildName?: string; channelId: string; channelName?: string; listeners: number }>
  forumStats: Awaited<ReturnType<typeof getForumStats>>
  forumEvents: Awaited<ReturnType<typeof listForumEvents>>
}

export type SummaryStat = {
  label: string
  value: string
  change?: string
  detail?: string
}

export type HomeMetrics = {
  stats: SummaryStat[]
  totals: {
    totalViews: number
    totalPosts: number
    featuredPosts: number
    latestPublishedAt: string | null
    serverCount: number
    activeUsers: number
    totalStreams: number
    commandsTotal: number
    uptimeValue: number
    uptimeLabel: string
    responseTimeMs: number
    voiceConnections: number
  }
  updatedAt: string
  activeVoiceConnections?: Array<{ guildId: string; guildName?: string; channelId: string; channelName?: string; listeners: number }>
}

type ChartPoint = Record<string, string | number>

export type AnalyticsOverview = {
  summaryCards: Array<{ label: string; value: string; change: string; detail: string }>
  userGrowthData: ChartPoint[]
  streamsData: ChartPoint[]
  sourceDistribution: Array<{ name: string; value: number; color: string }>
  geoDistribution: Array<{ name: string; value: number }>
  topPages: Array<{ path: string; views: number }>
  referrerHosts: Array<{ host: string; views: number }>
  referrerPaths: Array<{ host: string; path: string; views: number }>
  botSummary: Array<{ label: string; value: string; detail: string }>
  botHistory: Array<{ recordedAt: string; guildCount: number; activeListeners: number; totalStreams: number; avgResponseMs: number }>
  activeVoiceConnections: Array<{ guildId: string; guildName?: string; channelId: string; channelName?: string; listeners: number }>
  // Counts only; the public view replaces activeVoiceConnections with this.
  voiceConnectionSummary?: { channels: number; listeners: number }
  performanceMetrics: Array<{ metric: string; value: string; detail: string }>
  engagementMetrics: Array<{ metric: string; value: string; detail: string }>
  pageViews24h: number
  uniqueVisitors24h: number
  forumStats: ForumStats
  forumEvents: ForumEventRecord[]
  updatedAt: string
}

export type CombinedMetrics = {
  home: HomeMetrics
  analytics: AnalyticsOverview
}
