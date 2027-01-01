/** Numbers of the forum. */
import { logError as logDbError } from "../utils/error-handling"
import type { ForumStats } from "./forum-types"
import { getPool } from "./shared"

export const getForumStats = async (): Promise<ForumStats> => {
  try {
    const db = getPool()
    if (!db) {
      return {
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
    }

    const now = new Date()
    const since = new Date(now.getTime() - 24 * 3_600_000)
    const [categories, threads, posts, events24h, posts24h, threads24h, eventsLatest, categoryCounts] = await Promise.all([
      db.forumCategory.count(),
      db.forumThread.count(),
      db.forumPost.count(),
      db.forumEvent.count({ where: { createdAt: { gte: since } } }),
      db.forumPost.count({ where: { createdAt: { gte: since } } }),
      db.forumThread.count({ where: { createdAt: { gte: since } } }),
      db.forumEvent.findFirst({ orderBy: { createdAt: "desc" } }),
      db.forumCategory.findMany({
        select: { id: true, title: true, slug: true, threads: { select: { id: true } } },
        orderBy: { createdAt: "asc" },
      }),
    ])

    const activePosters24h = await db.forumPost.groupBy({
      by: ["authorId"],
      where: { createdAt: { gte: since }, authorId: { not: null } },
      _count: { authorId: true },
    })

    return {
      categories,
      threads,
      posts,
      events24h,
      posts24h,
      threads24h,
      activePosters24h: activePosters24h.length,
      lastEventAt: eventsLatest?.createdAt ? eventsLatest.createdAt.toISOString() : null,
      topCategories: categoryCounts
        .map((entry: { title: string; slug: string; threads: { id: string }[] }) => ({
          title: entry.title,
          slug: entry.slug,
          threads: entry.threads.length,
        }))
        .sort((a: { threads: number }, b: { threads: number }) => b.threads - a.threads)
        .slice(0, 6),
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to compute forum stats:", error)
    return {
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
  }
}
