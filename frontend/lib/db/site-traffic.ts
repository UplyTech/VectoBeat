/** Visits of the website, added up. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { NO_TRAFFIC } from "./site-traffic/none"
import { rowsOverTime } from "./site-traffic/over-time"

export const getSiteTrafficSummary = async (days = 30) => {
  try {
    const db = getPool()
    if (!db) {
      return NO_TRAFFIC
    }

    const sinceDaily = new Date(Date.now() - Math.max(days, 1) * 24 * 60 * 60 * 1000)
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000)

    const [
      totalViews,
      last24hViews,
      topPages,
      referrers,
      geo,
      uniquePathGroups,
      uniqueVisitorGroups,
      last24hVisitorGroups,
      referrerHostGroups,
      referrerPathGroups,
    ] = await Promise.all([
      db.sitePageView.count(),
      db.sitePageView.count({ where: { createdAt: { gte: since24h } } }),
      db.sitePageView.groupBy({
        by: ["path"],
        _count: { path: true },
        orderBy: { _count: { path: "desc" } },
        take: 8,
      }),
      db.sitePageView.groupBy({
        by: ["referrer"],
        _count: { referrer: true },
        orderBy: { _count: { referrer: "desc" } },
        take: 8,
      }),
      db.sitePageView.groupBy({
        by: ["country"],
        _count: { country: true },
        orderBy: { _count: { country: "desc" } },
        take: 8,
      }),
      db.sitePageView.groupBy({
        by: ["path"],
        _count: { _all: true },
      }),
      db.sitePageView.groupBy({
        by: ["ipHash"],
        where: { ipHash: { not: null } },
        _count: { _all: true },
      }),
      db.sitePageView.groupBy({
        by: ["ipHash"],
        where: { ipHash: { not: null }, createdAt: { gte: since24h } },
        _count: { _all: true },
      }),
      db.sitePageView.groupBy({
        by: ["referrerHost"],
        _count: { referrerHost: true },
        orderBy: { _count: { referrerHost: "desc" } },
        take: 8,
      }),
      db.sitePageView.groupBy({
        by: ["referrerHost", "referrerPath"],
        _count: { referrerHost: true },
        orderBy: { _count: { referrerHost: "desc" } },
        take: 12,
      }),
    ])
    const uniquePaths = uniquePathGroups.length
    const uniqueVisitors = uniqueVisitorGroups.length
    const last24hVisitors = last24hVisitorGroups.length

    const { dailyRows, monthlyRows } = await rowsOverTime(db, sinceDaily)

    return {
      totalViews,
      uniquePaths,
      uniqueVisitors,
      last24hViews,
      last24hVisitors,
      topPages: topPages.map((row) => ({
        path: row.path,
        views: Number(row._count.path),
      })),
      referrers: referrers.map((row) => ({
        referrer: row.referrer || "Direct",
        views: Number(row._count.referrer),
      })),
      referrerHosts: referrerHostGroups
        .filter((row) => row.referrerHost)
        .map((row) => ({
          host: row.referrerHost || "direct",
          views: Number(row._count.referrerHost),
        })),
      referrerPaths: referrerPathGroups
        .filter((row) => row.referrerHost)
        .map((row) => ({
          host: row.referrerHost || "direct",
          path: row.referrerPath || "/",
          views: Number(row._count.referrerHost),
        })),
      geo: geo
        .filter((row) => row.country)
        .map((row) => ({
          country: row.country!,
          views: Number(row._count.country),
        })),
      dailySeries: dailyRows.map((row) => ({
        date: row.bucket,
        views: Number(row.views),
        visitors: Number(row.visitors),
      })),
      monthlySeries: monthlyRows.map((row) => ({
        date: row.bucket,
        views: Number(row.views),
        visitors: Number(row.visitors),
      })),
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load site traffic summary:", error)
    return NO_TRAFFIC
  }
}
