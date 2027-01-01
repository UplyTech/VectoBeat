/** Numbers of the bot over time. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

interface BotMetricSnapshotInput {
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

export const BOT_SNAPSHOT_INTERVAL_MS = 60 * 1000

export const recordBotMetricSnapshot = async (payload: BotMetricSnapshotInput) => {
  try {
    const db = getPool()
    if (!db) return

    const lastSnapshot = await db.botMetricSnapshot.findFirst({
      orderBy: { recordedAt: "desc" },
      select: { recordedAt: true },
    })

    if (lastSnapshot && Date.now() - lastSnapshot.recordedAt.getTime() < BOT_SNAPSHOT_INTERVAL_MS) {
      return
    }

    await db.botMetricSnapshot.create({
      data: {
        guildCount: payload.guildCount,
        activeListeners: payload.activeListeners,
        totalStreams: payload.totalStreams,
        uptimePercent: payload.uptimePercent,
        avgResponseMs: payload.avgResponseMs,
        voiceConnections: payload.voiceConnections,
        incidents24h: payload.incidents24h,
        commands24h: payload.commands24h,
        shardsOnline: payload.shardsOnline,
        shardsTotal: payload.shardsTotal,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to record bot snapshot:", error)
  }
}

export const getLatestBotMetricSnapshot = async () => {
  try {
    const db = getPool()
    if (!db) return null
    const snapshot = await db.botMetricSnapshot.findFirst({
      orderBy: { recordedAt: "desc" },
    })
    return snapshot
  } catch (error) {
    logDbError("[VectoBeat] Failed to load latest bot snapshot:", error)
    return null
  }
}
