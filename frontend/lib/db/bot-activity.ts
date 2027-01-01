/** What happened in the bot. */
import { Prisma } from "@prisma/client"
import { logError as logDbError, logError } from "../utils/error-handling"
import { getPool } from "./shared"

type BotActivityEventInput = {
  type: string
  name?: string | null
  guildId?: string | null
  success?: boolean | null
  metadata?: Record<string, unknown> | null
  createdAt?: Date
}

export const recordBotActivityEvent = async (event: BotActivityEventInput) => {
  try {
    const db = getPool()
    if (!db) return
    await db.botActivityEvent.create({
      data: {
        type: event.type,
        name: event.name ?? null,
        guildId: event.guildId ?? null,
        success: event.success ?? null,
        metadata: event.metadata as Prisma.InputJsonValue,
        createdAt: event.createdAt ?? new Date(),
      },
    })
  } catch (error) {
    if (error && typeof error === "object" && (error as { code?: string }).code === "P2024") {
      logError("Skipping bot activity event due to pool exhaustion", null)
      return
    }
    logDbError("[VectoBeat] Failed to record bot activity event:", error)
  }
}

export type BotActivityEventSummary = {
  id: string
  type: string
  name: string | null
  guildId: string | null
  success: boolean | null
  metadata: Record<string, any> | null
  createdAt: string
}

export const listBotActivityEvents = async (limit = 200): Promise<BotActivityEventSummary[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.botActivityEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    })
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      name: row.name ?? null,
      guildId: row.guildId ?? null,
      success: row.success ?? null,
      metadata: (row.metadata as Record<string, any> | null) ?? null,
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list bot activity events:", error)
    return []
  }
}
