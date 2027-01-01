/** Data of a server for an export. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

export type QueueActionExport = {
  id: string
  action: string
  category: string | null
  description: string | null
  metadata: Record<string, any> | null
  createdAt: string
}

export const listQueueActionsForExport = async (guildId: string, limit = 500): Promise<QueueActionExport[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.automationAction.findMany({
      where: { guildId },
      orderBy: { createdAt: "desc" },
      take: limit,
    })
    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      category: row.category,
      description: row.description,
      metadata: (row.metadata as Record<string, any> | null) ?? null,
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list automation actions:", error)
    return []
  }
}

export type ModerationEventExport = {
  id: string
  type: string
  name: string | null
  metadata: Record<string, any> | null
  createdAt: string
}

export const listModerationEventsForExport = async (
  guildId: string,
  limit = 500,
): Promise<ModerationEventExport[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.botActivityEvent.findMany({
      where: {
        OR: [
          { guildId },
          { guildId: null },
        ],
        type: { contains: "moderation" },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    })
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      name: row.name,
      metadata: (row.metadata as Record<string, any> | null) ?? null,
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list moderation events:", error)
    return []
  }
}

export type BillingEntryExport = {
  id: string
  guildId: string
  tier: string
  status: string
  amount: string
  currency: string
  periodStart: string
  periodEnd: string
}

export const listBillingEntriesForExport = async (
  guildId: string,
  limit = 120,
): Promise<BillingEntryExport[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.subscription.findMany({
      where: { guildId },
      orderBy: { createdAt: "desc" },
      take: limit,
    })
    return rows.map((row) => ({
      id: row.id,
      guildId: row.guildId,
      tier: row.tier,
      status: row.status,
      amount: row.monthlyPrice?.toString() ?? "0",
      currency: "USD",
      periodStart: row.currentPeriodStart.toISOString(),
      periodEnd: row.currentPeriodEnd.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list billing entries:", error)
    return []
  }
}
