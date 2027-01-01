/** What the bot has tidied up by itself. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

type AutomationActionInput = {
  guildId: string
  action: string
  category?: string | null
  description?: string | null
  shardId?: number | null
  tier?: string | null
  metadata?: Record<string, unknown> | null
  createdAt?: Date
}

export const recordAutomationAction = async (action: AutomationActionInput) => {
  try {
    const db = getPool()
    if (!db) return
    await db.automationAction.create({
      data: {
        guildId: action.guildId,
        action: action.action,
        category: action.category ?? null,
        description: action.description ?? null,
        shardId: action.shardId ?? null,
        tier: action.tier ?? null,
        metadata: (action.metadata ?? null) as Prisma.InputJsonValue,
        createdAt: action.createdAt ?? new Date(),
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to record automation action:", error)
  }
}

export type AutomationActionRecord = {
  id: string
  guildId: string
  action: string
  category: string | null
  description: string | null
  tier: string | null
  shardId: number | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

export const getAutomationActionsForGuild = async (
  guildId: string,
  limit = 50,
): Promise<AutomationActionRecord[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const safeLimit = Math.max(1, Math.min(200, limit))
    const entries = await db.automationAction.findMany({
      where: { guildId },
      orderBy: { createdAt: "desc" },
      take: safeLimit,
    })
    return entries.map((entry) => ({
      id: entry.id,
      guildId: entry.guildId,
      action: entry.action,
      category: entry.category ?? null,
      description: entry.description ?? null,
      tier: entry.tier ?? null,
      shardId: entry.shardId ?? null,
      metadata: (entry.metadata as Record<string, unknown> | null) ?? null,
      createdAt: entry.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to load automation actions:", error)
    return []
  }
}
