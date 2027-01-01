/** Where visitors come from. */
import type { BaseMetrics } from "../types"
import { parseReferrerParts } from "../format"

export const referrersOf = (traffic: BaseMetrics["traffic"]) => {
  const hostCount = new Map<string, number>()
  const pathCount = new Map<string, { host: string; path: string; views: number} >()

  const aggregateReferrers = () => {
    traffic.referrers.forEach((entry) => {
      const { host, path } = parseReferrerParts(entry.referrer)
      if (host) {
        hostCount.set(host, (hostCount.get(host) ?? 0) + entry.views)
      }
      if (host && path && path !== "/") {
        const key = `${host}::${path}`
        const existing = pathCount.get(key)
        if (existing) {
          existing.views += entry.views
        } else {
          pathCount.set(key, { host, path, views: entry.views })
        }
      }
    })

    return {
      hosts: Array.from(hostCount.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([host, views]) => ({ host, views })),
      paths: Array.from(pathCount.values())
        .sort((a, b) => b.views - a.views)
        .slice(0, 12),
    }
  }

  const hasDbHosts = Array.isArray(traffic.referrerHosts) && traffic.referrerHosts.length > 0
  const hasDbPaths = Array.isArray(traffic.referrerPaths) && traffic.referrerPaths.length > 0

  const aggregated = !hasDbHosts || !hasDbPaths ? aggregateReferrers() : null

  const referrerHosts: Array<{ host: string; views: number} > = hasDbHosts
    ? (traffic as { referrerHosts: Array<{ host: string; views: number} >} ).referrerHosts.map((entry) => ({
      host: entry.host || "direct",
      views: entry.views,
    }))
    : aggregated?.hosts ?? []

  const referrerPaths = hasDbPaths
    ? (traffic as { referrerPaths: Array<{ host: string; path: string; views: number} >} ).referrerPaths.map((entry) => ({
      host: entry.host || "direct",
      path: entry.path || "/",
      views: entry.views,
    }))
    : aggregated?.paths ?? []
  return { referrerHosts, referrerPaths }
}
