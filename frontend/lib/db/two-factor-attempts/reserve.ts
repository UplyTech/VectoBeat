/** Takes one slot for an attempt. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "@/lib/utils/error-handling"
import { getPool } from "../shared"

export type TwoFactorReservation =
  | { window: number; consecutive: number }
  | { lockedUntil: Date }

/**
 * Takes one account-wide attempt slot before a code is checked. Two
 * counters go up together in one atomic UPDATE, and the same statement
 * checks the lock (R7-1, R7b-2: updateMany, affected rows must be 1), so parallel requests cannot check more codes than the
 * limits allow:
 * - `window`: checks in the current window of `windowMs`; an expired window
 *   or lock starts a new one;
 * - `consecutive`: failed codes in a row, never reset by time (R6-1).
 * From `backoffFrom - 1` failures in a row on, the slot is only taken
 * together with a provisional lock of `provisionalLockMs`: parallel requests
 * then find the account locked, so there is one guess per backoff period.
 * A valid code lifts the lock; a wrong one extends it to the full backoff.
 * `ignoreLock` (a confirmed session lifting the hard lock) skips the lock.
 * Returns the counters, `{ lockedUntil }` when locked, or null when the
 * counters cannot be written.
 */
export const reserveTwoFactorAttempt = async (
  discordId: string,
  now: Date,
  windowMs: number,
  options: { backoffFrom: number; provisionalLockMs: number; ignoreLock?: boolean },
): Promise<TwoFactorReservation | null> => {
  try {
    const db = getPool()
    if (!db) return null
    await db.userSecurity.updateMany({
      where: { discordId, twoFactorLockedUntil: { lte: now } },
      data: { twoFactorLockedUntil: null, twoFactorFailedAttempts: 0, twoFactorWindowStart: now },
    })
    await db.userSecurity.updateMany({
      where: {
        discordId,
        OR: [{ twoFactorWindowStart: null }, { twoFactorWindowStart: { lte: new Date(now.getTime() - windowMs) } }],
      },
      data: { twoFactorFailedAttempts: 0, twoFactorWindowStart: now },
    })
    const unlocked = options.ignoreLock ? {} : { OR: [{ twoFactorLockedUntil: null }, { twoFactorLockedUntil: { lte: now } }] }
    const increment = { twoFactorFailedAttempts: { increment: 1 }, twoFactorConsecutiveFailures: { increment: 1 } }
    // R7b-2: one UPDATE statement with all conditions (updateMany); MySQL
    // reports the affected rows reliably. Exactly one row means the slot is
    // taken; the counters are read afterwards and can only be higher than
    // this request's own values under parallel requests (stricter, never
    // looser).
    const take = async (where: Prisma.UserSecurityWhereInput, data: Prisma.UserSecurityUpdateManyMutationInput) =>
      (await db.userSecurity.updateMany({ where, data })).count === 1
    const taken =
      (await take({ discordId, ...unlocked, twoFactorConsecutiveFailures: { lt: options.backoffFrom - 1 } }, increment)) ||
      (await take({ discordId, ...unlocked }, { ...increment, twoFactorLockedUntil: new Date(now.getTime() + options.provisionalLockMs) }))
    const current = await db.userSecurity.findUnique({
      where: { discordId },
      select: { twoFactorFailedAttempts: true, twoFactorConsecutiveFailures: true, twoFactorLockedUntil: true },
    })
    if (!current) return null
    if (taken) return { window: current.twoFactorFailedAttempts, consecutive: current.twoFactorConsecutiveFailures }
    return { lockedUntil: current.twoFactorLockedUntil ?? new Date(now.getTime() + options.provisionalLockMs) }
  } catch (error) {
    logDbError("[VectoBeat] Failed to count two-factor attempt:", error)
    return null
  }
}
