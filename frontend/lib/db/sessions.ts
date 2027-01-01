/** Signed in devices. */
import { SESSION_DAYS } from "../session"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { sessionIsOver } from "./session-checks"

interface SessionRecord {
  id: string
  sessionHash: string
  userAgent: string | null
  ipAddress: string | null
  location: string | null
  createdAt: Date
  lastActive: Date
  revokedAt: Date | null
}

export interface ActiveSession {
  id: string
  ipAddress: string | null
  userAgent: string | null
  location: string | null
  createdAt: string
  lastActive: string
  revoked: boolean
}

const mapSessionRow = (row: SessionRecord): ActiveSession => ({
  id: row.id,
  ipAddress: row.ipAddress,
  userAgent: row.userAgent,
  location: row.location,
  createdAt: row.createdAt.toISOString(),
  lastActive: row.lastActive.toISOString(),
  revoked: Boolean(row.revokedAt),
})

export const getActiveSessions = async (discordId: string): Promise<ActiveSession[]> => {
  try {
    const db = getPool()
    if (!db) return []

    const sessions = await db.userSession.findMany({
      where: { discordId, revokedAt: null },
      orderBy: { lastActive: "desc" },
    })

    return sessions.filter((session) => !sessionIsOver(session.createdAt)).map((session) =>
      mapSessionRow({
        id: session.id,
        sessionHash: session.sessionHash,
        userAgent: session.userAgent,
        ipAddress: session.ipAddress,
        location: session.location,
        createdAt: session.createdAt,
        lastActive: session.lastActive,
        revokedAt: session.revokedAt,
      }),
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to load active sessions:", error)
    return []
  }
}

export const countActiveSessions = async (discordId: string) => {
  try {
    const db = getPool()
    if (!db) return 0

    return db.userSession.count({
      where: { discordId, revokedAt: null, createdAt: { gt: new Date(Date.now() - SESSION_DAYS * 86_400_000) } },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to count active sessions:", error)
    return 0
  }
}

export const revokeUserSession = async (discordId: string, sessionId: string) => {
  try {
    const db = getPool()
    if (!db) return false

    const result = await db.userSession.updateMany({
      where: { discordId, id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    })

    return result.count > 0
  } catch (error) {
    logDbError("[VectoBeat] Failed to revoke session:", error)
    return false
  }
}

/**
 * Revokes every open session of an account except `keepSessionHash` (the
 * caller's own; null revokes all). Used when 2FA is turned on (R6-4): a
 * stolen session cookie must not outlive that step. Throws when the write
 * fails, so the caller can report it.
 */
export const revokeOtherSessions = async (discordId: string, keepSessionHash: string | null) => {
  const db = getPool()
  if (!db) return 0
  const result = await db.userSession.updateMany({
    where: { discordId, revokedAt: null, ...(keepSessionHash ? { sessionHash: { not: keepSessionHash } } : {}) },
    data: { revokedAt: new Date() },
  })
  return result.count
}

export const revokeSessionByHash = async (discordId: string, sessionHash: string) => {
  try {
    const db = getPool()
    if (!db) return false

    const result = await db.userSession.updateMany({
      where: { discordId, sessionHash, revokedAt: null },
      data: { revokedAt: new Date() },
    })

    return result.count > 0
  } catch (error) {
    logDbError("[VectoBeat] Failed to revoke session by hash:", error)
    return false
  }
}
