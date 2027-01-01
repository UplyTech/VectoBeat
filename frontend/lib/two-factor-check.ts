import {
  consumeBackupCode,
  consumeTwoFactorStep,
  getTwoFactorAttemptState,
  lockTwoFactor,
  releaseSessionTwoFactorAttempt,
  reserveSessionTwoFactorAttempt,
  reserveTwoFactorAttempt,
  resetSessionTwoFactorAttempts,
  revokeSessionByHash,
  settleTwoFactorSuccess,
} from "./db"
import { matchTwoFactorStep } from "./two-factor"
import { normalizeBackupCode } from "./backup-codes"
import { hardLockedResult, lockedResult, sessionEnded, type TwoFactorCheckResult } from "./two-factor-check/answers"
import {
  TWO_FACTOR_CONSECUTIVE_MAX,
  TWO_FACTOR_SESSION_MAX_ATTEMPTS,
  TWO_FACTOR_WINDOW_MS,
  TWO_FACTOR_BACKOFF_FROM,
  TWO_FACTOR_ACCOUNT_MAX_ATTEMPTS,
} from "./two-factor-check/limits"
import { wrongCode } from "./two-factor-check/wrong-code"

export * from "./two-factor-check/limits"

export type { TwoFactorCheckResult } from "./two-factor-check/answers"

/**
 * Checks a TOTP code for an account, with attempt limits and a replay guard.
 *
 * - Per session (`sessionHash`, pending login or active): after five failed
 *   codes the session is revoked. Calls without a session (user API key)
 *   only have the account limits.
 * - Per account and window: at most 20 checks per 15 minutes over all
 *   sessions, then the challenge locks for 15 minutes (429, Retry-After).
 * - Per account, in a row (R6-1): the count survives windows and locks and
 *   is reset only by a successful sign-in (`signIn`). From 10 failures on
 *   every failure locks with exponential backoff (15 min doubling up to
 *   24 h); the lock is taken atomically with the attempt slot (R7-1), so
 *   there is one guess per backoff period even under parallel requests. At
 *   100 only a confirmed session (`sessionConfirmed`) may still check a
 *   code (423 for everyone else), even while a backoff lock runs; its valid
 *   code lifts both locks. The owner gets an email when the backoff starts
 *   and at the hard lock (login alerts on).
 *   Trade-off: someone holding the owner's Discord login blocks the owner's
 *   new sign-ins from the 10th failure in a row on, for up to 24 h per
 *   failure, and from 100 on until unlock. They cannot guess more than 100
 *   codes in a row and cannot end the owner's confirmed sessions; the owner
 *   unlocks from one of those, or support does
 *   (POST /api/admin/users/two-factor-unlock).
 * - All slots are taken before the code is compared, so parallel requests
 *   get no extra guesses.
 * - A valid code is accepted only if its time step is newer than the last
 *   accepted one.
 *
 * `requireEnabled` is false only for the setup step that turns 2FA on with
 * the freshly generated secret.
 */
export const checkTwoFactorCode = async (
  discordId: string,
  code: unknown,
  options: {
    requireEnabled: boolean
    sessionHash: string | null
    sessionConfirmed?: boolean
    signIn?: boolean
    /** Challenge only (R6-12): a ten-character backup code is accepted once instead of a TOTP code. */
    allowBackupCode?: boolean
  },
): Promise<TwoFactorCheckResult> => {
  const now = Date.now()
  const state = await getTwoFactorAttemptState(discordId)
  if (!state?.secret || (options.requireEnabled && !state.enabled)) {
    return { ok: false, status: 400, error: "Two-factor authentication is not set up for this account." }
  }
  const sessionHash = options.sessionHash || null
  const confirmed = Boolean(options.sessionConfirmed && sessionHash)
  const hardLocked = state.consecutiveFailures >= TWO_FACTOR_CONSECUTIVE_MAX
  if (hardLocked && !confirmed) {
    return hardLockedResult()
  }
  // R7-1: the owner lifting the hard lock from a confirmed session is not held up by the backoff lock.
  const ignoreLock = hardLocked && confirmed
  if (!ignoreLock && state.lockedUntil && state.lockedUntil.getTime() > now) {
    return lockedResult(state.lockedUntil, now)
  }

  let sessionAttempt = 0
  if (sessionHash) {
    const reserved = await reserveSessionTwoFactorAttempt(discordId, sessionHash)
    if (reserved === null) return sessionEnded()
    sessionAttempt = reserved
    if (sessionAttempt > TWO_FACTOR_SESSION_MAX_ATTEMPTS) {
      await revokeSessionByHash(discordId, sessionHash)
      return sessionEnded()
    }
  }

  const reserved = await reserveTwoFactorAttempt(discordId, new Date(now), TWO_FACTOR_WINDOW_MS, {
    backoffFrom: TWO_FACTOR_BACKOFF_FROM,
    provisionalLockMs: TWO_FACTOR_WINDOW_MS,
    ignoreLock,
  })
  if (reserved === null) {
    return { ok: false, status: 400, error: "Invalid verification code." }
  }
  if ("lockedUntil" in reserved) {
    // Another request holds the lock (R7-1); nothing was counted or checked.
    if (sessionHash) await releaseSessionTwoFactorAttempt(discordId, sessionHash)
    return lockedResult(reserved.lockedUntil, now)
  }
  const { window: accountAttempt, consecutive } = reserved
  if (consecutive > TWO_FACTOR_CONSECUTIVE_MAX && !confirmed) {
    // A parallel request reached the cap first; this one checks nothing.
    await settleTwoFactorSuccess(discordId, false)
    return hardLockedResult()
  }
  if (accountAttempt > TWO_FACTOR_ACCOUNT_MAX_ATTEMPTS) {
    await settleTwoFactorSuccess(discordId, false)
    const until = new Date(now + TWO_FACTOR_WINDOW_MS)
    await lockTwoFactor(discordId, until)
    return lockedResult(until, now)
  }

  const backupCode = options.allowBackupCode ? normalizeBackupCode(code) : null
  let step: number | null = null
  let accepted = false
  if (backupCode) {
    accepted = await consumeBackupCode(discordId, backupCode)
  } else {
    step = matchTwoFactorStep(state.secret, typeof code === "string" ? code : "", now)
    accepted = step !== null && (await consumeTwoFactorStep(discordId, step))
  }
  if (accepted) {
    if (sessionHash) await resetSessionTwoFactorAttempts(discordId, sessionHash)
    // Only a sign-in, or the owner lifting the hard lock, resets the count in a row.
    await settleTwoFactorSuccess(discordId, Boolean(options.signIn) || (hardLocked && confirmed))
    return { ok: true, step, method: backupCode ? "backup" : "totp" }
  }

  return wrongCode({ discordId, now, accountAttempt, consecutive, loginAlerts: state.loginAlerts, sessionHash, sessionAttempt })
}
