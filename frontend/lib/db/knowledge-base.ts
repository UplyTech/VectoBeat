/** Articles of the help. */
import type { ContactMessage } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

export type SupportKnowledgeArticle = {
  id: string
  subject: string
  summary: string
  status: string
  priority: string | null
  resolvedAt: string | null
  updatedAt: string
  category: string | null
}

export const listSupportKnowledgeBase = async (limit = 6): Promise<SupportKnowledgeArticle[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const statuses = ["resolved", "closed", "solved"]
    const rows = (await db.contactMessage.findMany({
      where: { status: { in: statuses } },
      orderBy: { updatedAt: "desc" },
      take: Math.max(1, Math.min(limit, 12)),
    })) as ContactMessage[]
    return rows.map((row) => ({
      id: row.id,
      subject: row.subject ?? row.topic ?? "Ticket",
      summary: (row.response || row.message || "").slice(0, 240) || "Resolved ticket",
      status: row.status,
      priority: row.priority ?? null,
      resolvedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
      updatedAt: row.updatedAt.toISOString(),
      category: row.topic ?? null,
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list support KB entries:", error)
    return []
  }
}
