/** Whether a session still counts. */
import { SESSION_DAYS } from "../session"
import { logError as logDbError } from "../utils/error-handling"
import { truncateIp } from "../ip-truncate"
import { getPool } from "./shared"

export const updateSessionActivity = async (discordId: string, sessionHash: string, details: { ipAddress?: string | null; userAgent?: string | null; location?: string | null }) => {
  try {
    const db = getPool()
    if (!db) return

    await db.userSession.updateMany({
      where: {
        discordId,
        sessionHash,
        revokedAt: null,
      },
      data: {
        ipAddress: truncateIp(details.ipAddress) || undefined,
        userAgent: details.userAgent || undefined,
        location: details.location || undefined,
        lastActive: new Date(),
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to update session activity:", error)
  }
}

export const sessionCheckWithoutDatabase = (env: Record<string, string | undefined> = process.env) =>
  env.NODE_ENV === "development"

type SessionMetadata = { ipAddress?: string | null; userAgent?: string | null; location?: string | null }

/**
 * "active" for a valid session, "pending" for a valid session whose 2FA
 * challenge is still open, null for no (or a revoked) session.
 */
export type SessionState = "active" | "pending" | null

export const sessionIsOver = (createdAt: Date | null | undefined) => Boolean(createdAt) && createdAt!.getTime() < Date.now() - SESSION_DAYS * 86_400_000

export const resolveSessionState = async (discordId: string, sessionHash: string, metadata?: SessionMetadata): Promise<SessionState> => {
  try {
    const db = getPool()
    // Without a database no session can be checked. Only local development
    // (NODE_ENV=development) may continue without one; everything else rejects.
    if (!db) return sessionCheckWithoutDatabase() ? "active" : null

    const session = await db.userSession.findFirst({
      where: {
        discordId,
        sessionHash,
        revokedAt: null,
      },
      select: { id: true, createdAt: true, lastActive: true, ipAddress: true, userAgent: true, twoFactorPending: true },
    })

    // The cookie ends after a week, and so does the session, however often somebody uses a copy of it.
    if (!session || sessionIsOver(session.createdAt)) return null

    // Update metadata if it has changed or if it's been more than 5 minutes since last update to avoid excessive writes
    const now = Date.now()
    const fiveMinutesAgo = now - 5 * 60 * 1000
    const shouldUpdate =
      !session.lastActive ||
      session.lastActive.getTime() < fiveMinutesAgo ||
      (metadata?.ipAddress && truncateIp(metadata.ipAddress) !== session.ipAddress) ||
      (metadata?.userAgent && metadata.userAgent !== session.userAgent)

    if (shouldUpdate && metadata) {
      void updateSessionActivity(discordId, sessionHash, metadata)
    }

    return session.twoFactorPending ? "pending" : "active"
  } catch (error) {
    logDbError("[VectoBeat] Failed to validate session hash:", error)
    return null
  }
}

/** True only for an active session; a session with an open 2FA challenge does not count. */
export const validateSessionHash = async (discordId: string, sessionHash: string, metadata?: SessionMetadata) =>
  (await resolveSessionState(discordId, sessionHash, metadata)) === "active"

/** Marks the session as past the 2FA challenge. Call only after a valid TOTP code. */
export const markSessionTwoFactorVerified = async (discordId: string, sessionHash: string) => {
  try {
    const db = getPool()
    if (!db) return false
    const result = await db.userSession.updateMany({
      where: { discordId, sessionHash, revokedAt: null },
      data: { twoFactorPending: false },
    })
    return result.count > 0
  } catch (error) {
    logDbError("[VectoBeat] Failed to confirm two-factor session:", error)
    return false
  }
}

export const getSessionByHash = async (sessionHash: string) => {
  try {
    const db = getPool()
    if (!db) return null

    const session = await db.userSession.findFirst({
      where: {
        sessionHash,
        revokedAt: null,
      },
      select: { discordId: true, createdAt: true },
    })

    return session && !sessionIsOver(session.createdAt) ? session.discordId : null
  } catch (error) {
    logDbError("[VectoBeat] Failed to lookup session by hash:", error)
    return null
  }
}
