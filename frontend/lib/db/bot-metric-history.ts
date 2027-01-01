/** Numbers of the bot for a period. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

export type BotMetricHistoryEntry = {
  recordedAt: string
  guildCount: number
  activeListeners: number
  totalStreams: number
  uptimePercent: number
  avgResponseMs: number
  voiceConnections: number
  incidents24h: number
  commands24h: number
  shardsOnline: number
  shardsTotal: number
}

export const getBotMetricHistory = async (limit = 60): Promise<BotMetricHistoryEntry[]> => {
  try {
    const db = getPool()
    if (!db) return []

    const snapshots = await db.botMetricSnapshot.findMany({
      orderBy: { recordedAt: "desc" },
      take: limit,
    })

    return snapshots
      .map((snapshot) => ({
        recordedAt: snapshot.recordedAt.toISOString(),
        guildCount: snapshot.guildCount,
        activeListeners: snapshot.activeListeners,
        totalStreams: snapshot.totalStreams,
        uptimePercent: snapshot.uptimePercent,
        avgResponseMs: snapshot.avgResponseMs,
        voiceConnections: snapshot.voiceConnections,
        incidents24h: snapshot.incidents24h,
        commands24h: snapshot.commands24h,
        shardsOnline: snapshot.shardsOnline,
        shardsTotal: snapshot.shardsTotal,
      }))
      .reverse()
  } catch (error) {
    logDbError("[VectoBeat] Failed to load bot metric history:", error)
    return []
  }
}
