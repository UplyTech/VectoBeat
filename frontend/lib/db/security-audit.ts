/** Changes that matter for security. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { automationEvent, apiEvent, matchesActor, type SecurityAuditEventRecord } from "./security-audit/events"

export type { SecurityAuditEventRecord } from "./security-audit/events"

/**
 * Lasting audit entry for a staff action on a user account (R7-4), kept in
 * the existing automation_actions audit table under the key
 * `account:<discordId>` (no guild). Unlike recordAutomationAction it throws
 * when the entry cannot be written, so the caller can refuse the action.
 */
export const recordAccountSecurityAudit = async (entry: {
  targetId: string
  actorId: string
  action: string
  description: string
}) => {
  const db = getPool()
  if (!db) throw new Error("Audit log unavailable")
  await db.automationAction.create({
    data: {
      guildId: `account:${entry.targetId}`,
      action: entry.action,
      category: "admin",
      description: entry.description,
      metadata: { actorId: entry.actorId, targetId: entry.targetId } as Prisma.InputJsonValue,
      createdAt: new Date(),
    },
  })
}

type SecurityAuditOptions = {
  limit?: number
  from?: Date | null
  to?: Date | null
  actor?: string | null
  type?: "command" | "api" | "admin"
}

export const listSecurityAuditEvents = async (
  guildId: string,
  options: SecurityAuditOptions = {},
): Promise<SecurityAuditEventRecord[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const limit = Math.max(25, Math.min(500, options.limit ?? 100))
    const fetchSpan = Math.min(400, limit * 2)
    const actorFilter = options.actor?.toLowerCase().trim() || null

    const automationWhere: Prisma.AutomationActionWhereInput = { guildId }
    if (options.from || options.to) {
      automationWhere.createdAt = {}
      if (options.from) {
        automationWhere.createdAt.gte = options.from
      }
      if (options.to) {
        automationWhere.createdAt.lte = options.to
      }
    }

    const apiWhere: Prisma.ApiTokenEventWhereInput = { guildId }
    if (options.from || options.to) {
      apiWhere.createdAt = {}
      if (options.from) {
        apiWhere.createdAt.gte = options.from
      }
      if (options.to) {
        apiWhere.createdAt.lte = options.to
      }
    }
    if (actorFilter) {
      apiWhere.OR = [
        { actorName: { contains: actorFilter } },
        { actorId: { contains: actorFilter } },
      ]
    }

    const [automationRows, apiRows] = await Promise.all([
      db.automationAction.findMany({
        where: automationWhere,
        orderBy: { createdAt: "desc" },
        take: fetchSpan,
      }),
      db.apiTokenEvent.findMany({
        where: apiWhere,
        orderBy: { createdAt: "desc" },
        take: fetchSpan,
      }),
    ])

    const combined = [...automationRows.map(automationEvent), ...apiRows.map(apiEvent)]
      .filter((event) => (!options.type ? true : event.type === options.type))
      .filter((event) => matchesActor(event, actorFilter))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit)
    return combined
  } catch (error) {
    logDbError("[VectoBeat] Failed to gather security audit events:", error)
    return []
  }
}
