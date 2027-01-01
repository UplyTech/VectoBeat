/** The history of sign-ins. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

interface LoginEventParams {
  discordId: string
  sessionId: string | null
  ipAddress?: string | null
  userAgent?: string | null
  location?: string | null
  notified?: boolean
}

export const recordLoginEvent = async (params: LoginEventParams) => {
  try {
    const db = getPool()
    if (!db) return

    await db.userLoginEvent.create({
      data: {
        discordId: params.discordId,
        sessionId: params.sessionId,
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent || null,
        location: params.location || null,
        notified: params.notified ?? false,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to record login event:", error)
  }
}

/** Sign-in rows of exactly one account, newest first (M9: callers check who may read them). */
export const listLoginEventsFor = async (discordId: string, limit = 50) => {
  const db = getPool()
  if (!db) return []
  return db.userLoginEvent.findMany({
    where: { discordId },
    orderBy: { createdAt: "desc" },
    take: Math.max(1, Math.min(200, limit)),
    select: { id: true, createdAt: true, ipAddress: true, location: true, userAgent: true },
  })
}
