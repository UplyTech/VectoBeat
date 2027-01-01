/** The forum: deletions and what the team sees. */
import { changed } from "../site-cache"
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import type { ForumEventRecord } from "./forum-types"

export const deleteForumThread = async (threadId: string) => {
  try {
    const db = getPool()
    if (!db) return false

    await db.forumPost.deleteMany({ where: { threadId } })
    await db.forumThread.delete({ where: { id: threadId } })
    changed("forum")
    return true
  } catch (error) {
    logDbError("[VectoBeat] Failed to delete forum thread:", error)
    return false
  }
}

export const deleteForumPost = async (postId: string) => {
  try {
    const db = getPool()
    if (!db) return false
    await db.forumPost.delete({ where: { id: postId } })
    changed("forum")
    return true
  } catch (error) {
    logDbError("[VectoBeat] Failed to delete forum post:", error)
    return false
  }
}

export const recordForumEvent = async (payload: {
  action: string
  entityType: string
  entityId: string
  actorId?: string | null
  actorName?: string | null
  actorRole?: string | null
  categorySlug?: string | null
  threadId?: string | null
  metadata?: Record<string, any> | null
}): Promise<void> => {
  try {
    const db = getPool()
    if (!db) return
    await db.forumEvent.create({
      data: {
        action: payload.action,
        entityType: payload.entityType,
        entityId: payload.entityId,
        actorId: payload.actorId ?? null,
        actorName: payload.actorName ?? null,
        actorRole: payload.actorRole ?? "member",
        categorySlug: payload.categorySlug ?? null,
        threadId: payload.threadId ?? null,
        metadata: (payload.metadata ?? {}) as Prisma.InputJsonValue,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to record forum event:", error)
  }
}

export const listForumEvents = async (
  limit = 50,
  options?: { sinceHours?: number; categorySlug?: string },
): Promise<ForumEventRecord[]> => {
  const since =
    options?.sinceHours && Number.isFinite(options.sinceHours) ? new Date(Date.now() - options.sinceHours * 3_600_000) : null
  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.forumEvent.findMany({
      where: {
        ...(since ? { createdAt: { gte: since } } : {}),
        ...(options?.categorySlug ? { categorySlug: options.categorySlug } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: Math.max(1, Math.min(limit, 200)),
    })
    return rows.map((row: {
      id: string
      action: string
      entityType: string
      entityId: string
      actorId: string | null
      actorName: string | null
      actorRole: string
      categorySlug: string | null
      threadId: string | null
      metadata: unknown
      createdAt: Date
    }) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      actorId: row.actorId ?? null,
      actorName: row.actorName ?? null,
      actorRole: row.actorRole,
      categorySlug: row.categorySlug ?? null,
      threadId: row.threadId ?? null,
      metadata: (row.metadata as Record<string, any> | null) ?? null,
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list forum events:", error)
    return []
  }
}
