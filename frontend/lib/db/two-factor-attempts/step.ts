/** A code counts once. */
import { logError as logDbError } from "@/lib/utils/error-handling"
import { getPool } from "../shared"

/**
 * Accepts a TOTP time step once: succeeds only when the step is newer than
 * the last accepted one (compare-and-set), and then resets the attempt
 * counter. False means the code was already used (replay).
 */
export const consumeTwoFactorStep = async (discordId: string, step: number) => {
  try {
    const db = getPool()
    if (!db) return false
    const result = await db.userSecurity.updateMany({
      where: { discordId, OR: [{ twoFactorLastStep: null }, { twoFactorLastStep: { lt: step } }] },
      data: { twoFactorLastStep: step, twoFactorFailedAttempts: 0, twoFactorLockedUntil: null, twoFactorWindowStart: null },
    })
    return result.count > 0
  } catch (error) {
    logDbError("[VectoBeat] Failed to store two-factor step:", error)
    return false
  }
}
