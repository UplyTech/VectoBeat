/** Months, and how long the bot was there. */
import { format } from "date-fns"
import type { BotMetricHistoryEntry } from "../db"
import type { CountedPost } from "./types"
import { normalizeNumber } from "./format"

export const getMonthBuckets = (posts: CountedPost[]) => {
  const buckets = new Map<
    string,
    {
      label: string
      timestamp: number
      views: number
      posts: number
      featured: number
    }
  >()

  posts.forEach((post) => {
    const date = new Date(post.publishedAt)
    if (Number.isNaN(date.getTime())) {
      return
    }
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
    if (!buckets.has(key)) {
      buckets.set(key, {
        label: format(date, "MMM yyyy"),
        timestamp: date.getTime(),
        views: 0,
        posts: 0,
        featured: 0,
      })
    }
    const bucket = buckets.get(key)!
    bucket.views += post.views ?? 0
    bucket.posts += 1
    if (post.featured) {
      bucket.featured += 1
    }
  })

  return Array.from(buckets.values()).sort((a, b) => a.timestamp - b.timestamp)
}

export const computeUptimeAvailability = (history: BotMetricHistoryEntry[]): number => {
  if (!history.length) {
    return 0
  }
  const latestPercent = normalizeNumber(history[history.length - 1]?.uptimePercent)
  if (latestPercent > 0) {
    return Math.min(100, latestPercent)
  }

  const points = history
    .map((entry) => ({
      ts: new Date(entry.recordedAt).getTime(),
    }))
    .filter((entry) => Number.isFinite(entry.ts))
    .sort((a, b) => a.ts - b.ts)

  if (!points.length) {
    return 0
  }

  const now = Date.now()
  const start = points[0]!.ts
  const totalMs = Math.max(now - start, 1)
  let uptimeMs = 0
  for (let i = 1; i < points.length; i += 1) {
    const gap = Math.max(points[i]!.ts - points[i - 1]!.ts, 0)
    uptimeMs += gap
  }
  uptimeMs += Math.max(now - points[points.length - 1]!.ts, 0)

  const percent = (uptimeMs / totalMs) * 100
  return Math.min(100, Math.max(percent, 0))
}
