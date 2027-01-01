/** Wrong codes within one sign-in. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

/**
 * Takes one 2FA attempt slot of a session (pending or active). Returns the
 * session's count, or null when the session is gone or revoked.
 */
export const reserveSessionTwoFactorAttempt = async (discordId: string, sessionHash: string): Promise<number | null> => {
  try {
    const db = getPool()
    if (!db) return null
    const where = { discordId, sessionHash, revokedAt: null }
    const result = await db.userSession.updateMany({ where, data: { twoFactorFailedAttempts: { increment: 1 } } })
    if (result.count === 0) return null
    const row = await db.userSession.findFirst({ where, select: { twoFactorFailedAttempts: true } })
    return row ? row.twoFactorFailedAttempts : null
  } catch (error) {
    logDbError("[VectoBeat] Failed to count session two-factor attempt:", error)
    return null
  }
}

/** Gives back a session slot taken for a check that never ran (account locked, R7-1). */
export const releaseSessionTwoFactorAttempt = async (discordId: string, sessionHash: string) => {
  try {
    const db = getPool()
    if (!db) return
    await db.userSession.updateMany({
      where: { discordId, sessionHash, twoFactorFailedAttempts: { gt: 0 } },
      data: { twoFactorFailedAttempts: { increment: -1 } },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to release session two-factor attempt:", error)
  }
}

/** A valid code resets the session's failure count. */
export const resetSessionTwoFactorAttempts = async (discordId: string, sessionHash: string) => {
  try {
    const db = getPool()
    if (!db) return
    await db.userSession.updateMany({ where: { discordId, sessionHash }, data: { twoFactorFailedAttempts: 0 } })
  } catch (error) {
    logDbError("[VectoBeat] Failed to reset session two-factor attempts:", error)
  }
}
