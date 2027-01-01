/** What everybody may see of the numbers. */
import type { AnalyticsOverview, HomeMetrics, CombinedMetrics } from "./types"

// Drops query string and fragment so tokens, ids or search terms in URLs are not published.
export const stripQuery = (path: string) => {
  const cut = path.search(/[?#]/)
  const base = cut === -1 ? path : path.slice(0, cut)
  return base || "/"
}

const mergeByKey = <T extends { views: number }>(rows: T[], keyOf: (row: T) => string) => {
  const merged = new Map<string, T>()
  for (const row of rows) {
    const key = keyOf(row)
    const existing = merged.get(key)
    if (existing) existing.views += row.views
    else merged.set(key, { ...row })
  }
  return Array.from(merged.values()).sort((a, b) => b.views - a.views)
}

/**
 * What anonymous visitors and sockets get: voice connections only as counts
 * (no guild or channel ids or names), page paths without query strings, nothing
 * about who wrote in the forum or where visitors came from. The full overview
 * stays for verified admins.
 */
export const toPublicAnalytics = (analytics: AnalyticsOverview): AnalyticsOverview => {
  const voice = Array.isArray(analytics.activeVoiceConnections) ? analytics.activeVoiceConnections : []
  return {
    ...analytics,
    activeVoiceConnections: [],
    voiceConnectionSummary: analytics.voiceConnectionSummary ?? {
      channels: voice.length,
      listeners: voice.reduce((sum, entry) => sum + (Number(entry.listeners) || 0), 0),
    },
    topPages: mergeByKey(
      (analytics.topPages ?? []).map((row) => ({ path: stripQuery(row.path), views: row.views })),
      (row) => row.path,
    ),
    referrerHosts: [],
    referrerPaths: [],
    forumEvents: [],
  }
}

export const toPublicHomeMetrics = (home: HomeMetrics): HomeMetrics => {
  const rest: HomeMetrics = { ...home }
  delete rest.activeVoiceConnections
  return rest
}

export const toPublicCombined = (metrics: CombinedMetrics): CombinedMetrics => ({
  home: toPublicHomeMetrics(metrics.home),
  analytics: toPublicAnalytics(metrics.analytics),
})
