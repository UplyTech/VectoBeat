/** The forum: areas, threads and answers. */
import { FORUM_TOPICS } from "../forum-topics"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import type { ForumCategoryRecord, ForumThreadRecord, ForumPostRecord } from "./forum-types"

const DEFAULT_FORUM_CATEGORIES: Array<{ title: string; slug: string; description: string }> = FORUM_TOPICS.map((topic) => ({
  title: topic.title.en,
  slug: topic.slug,
  description: topic.description.en,
}))

const seedForumCategories = async () => {
  try {
    const db = getPool()
    if (!db) return []
    const existing = await db.forumCategory.count()
    if (existing > 0) return []

    await db.forumCategory.createMany({
      data: DEFAULT_FORUM_CATEGORIES.map((entry) => ({
        title: entry.title,
        slug: entry.slug,
        description: entry.description,
      })),
      skipDuplicates: true,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to seed forum categories:", error)
  }
  return []
}

export const listForumCategories = async (): Promise<ForumCategoryRecord[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = (await db.forumCategory.findMany({
      include: { threads: { where: { visibility: "public" }, select: { id: true } } },
      orderBy: { createdAt: "asc" },
    })) as Array<{
      id: string
      title: string
      description: string | null
      slug: string
      threads: { id: string }[]
    }>
    if (!rows.length) {
      await seedForumCategories()
      return listForumCategories()
    }
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description ?? null,
      slug: row.slug,
      threadCount: row.threads.length,
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list forum categories:", error)
    return []
  }
}

export const listForumThreads = async (categorySlug?: string): Promise<ForumThreadRecord[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const where = { visibility: "public", ...(categorySlug ? { category: { slug: categorySlug } } : {}) }
    const rows = (await db.forumThread.findMany({
      where,
      include: { category: { select: { slug: true, title: true } } },
      orderBy: { updatedAt: "desc" },
      take: 20,
    })) as Array<{
      id: string
      categoryId: string
      category: { slug: string | null; title: string | null } | null
      title: string
      summary: string | null
      status: string
      authorId: string | null
      authorName: string | null
      tags: string | null
      replies: number
      lastReplyAt: Date | null
      createdAt: Date
    }>
    return rows.map((row) => ({
      id: row.id,
      categoryId: row.categoryId,
      categorySlug: row.category?.slug ?? null,
      categoryTitle: row.category?.title ?? null,
      title: row.title,
      summary: row.summary ?? null,
      status: row.status,
      authorId: row.authorId ?? null,
      authorName: row.authorName ?? null,
      tags: (row.tags || "").split(",").map((t: string) => t.trim()).filter(Boolean),
      replies: row.replies,
      lastReplyAt: row.lastReplyAt ? row.lastReplyAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list forum threads:", error)
    return []
  }
}

export const listForumPosts = async (threadId: string): Promise<ForumPostRecord[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = (await db.forumPost.findMany({
      where: { threadId, visibility: "public" },
      orderBy: { createdAt: "asc" },
      take: 50,
    })) as Array<{
      id: string
      threadId: string
      authorId: string | null
      authorName: string | null
      role: string
      body: string
      createdAt: Date
    }>
    return rows.map((row) => ({
      id: row.id,
      threadId: row.threadId,
      authorId: row.authorId ?? null,
      authorName: row.authorName ?? null,
      role: row.role,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list forum posts:", error)
    return []
  }
}
