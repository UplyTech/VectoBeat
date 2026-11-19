import {
  consumeTwoFactorStep,
  getTwoFactorAttemptState,
  lockTwoFactor,
  reserveSessionTwoFactorAttempt,
  reserveTwoFactorAttempt,
  resetSessionTwoFactorAttempts,
  revokeSessionByHash,
} from "./db"
import { matchTwoFactorStep } from "./two-factor"

/** Failed codes a session (pending or active) may send before it is revoked. */
export const TWO_FACTOR_SESSION_MAX_ATTEMPTS = 5
/** Failed codes per account and window, over all sessions, before the account's challenge locks. */
export const TWO_FACTOR_ACCOUNT_MAX_ATTEMPTS = 20
/** Window of the account limit, and how long the lock lasts. */
export const TWO_FACTOR_WINDOW_MS = 15 * 60 * 1000

export type TwoFactorCheckResult =
  | { ok: true; step: number }
  | { ok: false; status: 400 | 401 | 429; error: string; retryAfterSeconds?: number }

const lockedResult = (until: Date, now: number): TwoFactorCheckResult => ({
  ok: false,
  status: 429,
  error: "Too many invalid codes for this account. Try again later.",
  retryAfterSeconds: Math.max(1, Math.ceil((until.getTime() - now) / 1000)),
})

const sessionEnded = (): TwoFactorCheckResult => ({
  ok: false,
  status: 401,
  error: "Too many invalid codes. This session was ended; sign in again.",
})

/**
 * Checks a TOTP code for an account, with attempt limits and a replay guard.
 *
 * - Per session (`sessionHash`, pending login or active): after five failed
 *   codes the session is revoked. An attacker with a stolen Discord login or
 *   session cookie only burns that session; the owner can still sign in with
 *   a new one. Calls without a session (user API key) only have the account
 *   limit.
 * - Per account: at most 20 checks per 15-minute window over all sessions,
 *   against guessing through many sessions; then the challenge locks for
 *   15 minutes (429 with Retry-After).
 * - Both slots are taken before the code is compared, so parallel requests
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
  options: { requireEnabled: boolean; sessionHash: string | null },
): Promise<TwoFactorCheckResult> => {
  const now = Date.now()
  const state = await getTwoFactorAttemptState(discordId)
  if (!state?.secret || (options.requireEnabled && !state.enabled)) {
    return { ok: false, status: 400, error: "Two-factor authentication is not set up for this account." }
  }
  if (state.lockedUntil && state.lockedUntil.getTime() > now) {
    return lockedResult(state.lockedUntil, now)
  }

  const sessionHash = options.sessionHash || null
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

  const accountAttempt = await reserveTwoFactorAttempt(discordId, new Date(now), TWO_FACTOR_WINDOW_MS)
  if (accountAttempt === null) {
    return { ok: false, status: 400, error: "Invalid verification code." }
  }
  if (accountAttempt > TWO_FACTOR_ACCOUNT_MAX_ATTEMPTS) {
    const until = new Date(now + TWO_FACTOR_WINDOW_MS)
    await lockTwoFactor(discordId, until)
    return lockedResult(until, now)
  }

  const step = matchTwoFactorStep(state.secret, typeof code === "string" ? code : "", now)
  if (step !== null && (await consumeTwoFactorStep(discordId, step))) {
    if (sessionHash) await resetSessionTwoFactorAttempts(discordId, sessionHash)
    return { ok: true, step }
  }

  if (accountAttempt >= TWO_FACTOR_ACCOUNT_MAX_ATTEMPTS) {
    await lockTwoFactor(discordId, new Date(now + TWO_FACTOR_WINDOW_MS))
  }
  if (sessionHash && sessionAttempt >= TWO_FACTOR_SESSION_MAX_ATTEMPTS) {
    await revokeSessionByHash(discordId, sessionHash)
    return sessionEnded()
  }
  return { ok: false, status: 400, error: "Invalid verification code." }
}

/** Response init for a failed check: status and, when locked, Retry-After. */
export const twoFactorFailureInit = (result: Extract<TwoFactorCheckResult, { ok: false }>): ResponseInit => ({
  status: result.status,
  ...(result.retryAfterSeconds ? { headers: { "Retry-After": String(result.retryAfterSeconds) } } : {}),
})
