/** What happened to the keys of a server. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

export type ApiTokenEventRecord = {
  id: string
  guildId: string
  tokenId: string
  action: string
  actorId: string | null
  actorName: string | null
  metadata: Record<string, any> | null
  createdAt: string
}

export type ApiTokenEventInput = {
  guildId: string
  tokenId: string
  action: string
  actorId: string | null
  actorName: string | null
  metadata?: Record<string, any> | null
}

export const recordApiTokenEvent = async (payload: ApiTokenEventInput): Promise<void> => {
  try {
    const db = getPool()
    if (!db) return
    await db.apiTokenEvent.create({
      data: {
        guildId: payload.guildId,
        tokenId: payload.tokenId,
        action: payload.action,
        actorId: payload.actorId,
        actorName: payload.actorName,
        metadata: payload.metadata as Prisma.JsonObject | undefined,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to record API token event:", error)
  }
}

export const listApiTokenEvents = async (guildId: string, limit = 15): Promise<ApiTokenEventRecord[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.apiTokenEvent.findMany({
      where: { guildId },
      orderBy: { createdAt: "desc" },
      take: limit,
    })
    return rows.map((row) => ({
      id: row.id,
      guildId: row.guildId,
      tokenId: row.tokenId,
      action: row.action,
      actorId: row.actorId,
      actorName: row.actorName,
      metadata: (row.metadata as Record<string, any> | null) ?? null,
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list API token events:", error)
    return []
  }
}
