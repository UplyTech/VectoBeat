/** Counts wrong codes and locks for a while. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { readTwoFactorSecret } from "./security-settings"

export { reserveTwoFactorAttempt } from "./two-factor-attempts/reserve"
export type { TwoFactorReservation } from "./two-factor-attempts/reserve"
export { consumeTwoFactorStep } from "./two-factor-attempts/step"

export type TwoFactorAttemptState = {
  enabled: boolean
  secret: string | null
  failedAttempts: number
  /** Failed codes in a row over all windows (R6-1). */
  consecutiveFailures: number
  lockedUntil: Date | null
  lastStep: number | null
  /** The owner wants security emails (R7-1: lock alerts). */
  loginAlerts: boolean
}

/** Secret, attempt counter, lock and last accepted time step of an account's TOTP. */
export const getTwoFactorAttemptState = async (discordId: string): Promise<TwoFactorAttemptState | null> => {
  try {
    const db = getPool()
    if (!db) return null
    const row = await db.userSecurity.findUnique({ where: { discordId } })
    if (!row) return null
    return {
      enabled: row.twoFactorEnabled,
      secret: row.twoFactorSecret ? await readTwoFactorSecret(discordId, row.twoFactorSecret) : null,
      failedAttempts: row.twoFactorFailedAttempts ?? 0,
      consecutiveFailures: row.twoFactorConsecutiveFailures ?? 0,
      lockedUntil: row.twoFactorLockedUntil ?? null,
      lastStep: row.twoFactorLastStep ?? null,
      loginAlerts: row.loginAlerts ?? true,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load two-factor state:", error)
    return null
  }
}

export const lockTwoFactor = async (discordId: string, until: Date) => {
  try {
    const db = getPool()
    if (!db) return
    await db.userSecurity.updateMany({
      where: { discordId, OR: [{ twoFactorLockedUntil: null }, { twoFactorLockedUntil: { lt: until } }] },
      data: { twoFactorLockedUntil: until },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to lock two-factor challenge:", error)
  }
}

/**
 * Settles the consecutive-failure slot that a successful check reserved
 * (R6-1). `reset` (successful sign-in, owner unlock) sets the count to 0;
 * otherwise only this check's own slot is given back.
 */
export const settleTwoFactorSuccess = async (discordId: string, reset: boolean) => {
  try {
    const db = getPool()
    if (!db) return
    if (reset) {
      await db.userSecurity.updateMany({ where: { discordId }, data: { twoFactorConsecutiveFailures: 0 } })
    } else {
      await db.userSecurity.updateMany({
        where: { discordId, twoFactorConsecutiveFailures: { gt: 0 } },
        data: { twoFactorConsecutiveFailures: { increment: -1 } },
      })
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to settle two-factor attempt:", error)
  }
}

/** Staff action (R6-1): lifts every 2FA lock and counter of an account. */
export const unlockTwoFactor = async (discordId: string) => {
  const db = getPool()
  if (!db) return false
  const result = await db.userSecurity.updateMany({
    where: { discordId },
    data: { twoFactorConsecutiveFailures: 0, twoFactorFailedAttempts: 0, twoFactorLockedUntil: null, twoFactorWindowStart: null },
  })
  return result.count > 0
}
