/** Messages to us: lists. */
import type { ContactMessage } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { buildContactCategoryWhere, mapContactMessage } from "./contact-messages-rows"

export const listContactMessages = async (options?: { scope?: "contact" | "ticket" }) => {
  try {
    const db = getPool()
    if (!db) return []

    const scopeFilter = buildContactCategoryWhere(options?.scope)
    const openStatuses = ["open", "waiting"]
    const openWhere = scopeFilter
      ? { AND: [scopeFilter, { status: { in: openStatuses } }] }
      : { status: { in: openStatuses } }
    const otherWhere = scopeFilter
      ? { AND: [scopeFilter, { NOT: { status: { in: openStatuses } } }] }
      : { NOT: { status: { in: openStatuses } } }

    const [openMessages, otherMessages] = await Promise.all([
      db.contactMessage.findMany({
        where: openWhere,
        orderBy: { createdAt: "desc" },
      }),
      db.contactMessage.findMany({
        where: otherWhere,
        orderBy: { createdAt: "desc" },
      }),
    ])

    return [...openMessages, ...otherMessages].map((row) =>
      mapContactMessage({
        id: row.id,
        name: row.name,
        email: row.email,
        company: row.company,
        topic: row.topic,
        priority: row.priority,
        subject: row.subject,
        message: row.message,
        status: row.status,
        response: row.response,
        respondedBy: row.respondedBy,
        respondedAt: row.respondedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      }),
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to load contact messages:", error)
    return []
  }
}

export const listContactMessagesByEmail = async (
  email: string,
  limit = 25,
  options?: { scope?: "contact" | "ticket" },
) => {
  try {
    const db = getPool()
    if (!db) return []

    const scopeFilter = buildContactCategoryWhere(options?.scope)
    const baseWhere = {
      email: email.trim().toLowerCase(),
    }
    const where = scopeFilter ? { AND: [scopeFilter, baseWhere] } : baseWhere

    const result = await db.contactMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    })

    return result.map((row: ContactMessage) =>
      mapContactMessage({
        id: row.id,
        name: row.name,
        email: row.email,
        company: row.company,
        topic: row.topic,
        priority: row.priority,
        subject: row.subject,
        message: row.message,
        status: row.status,
        response: row.response,
        respondedBy: row.respondedBy,
        respondedAt: row.respondedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      }),
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to load contact messages by email:", error)
    return []
  }
}
