import { consumeTwoFactorStep, getTwoFactorAttemptState, lockTwoFactor, reserveTwoFactorAttempt } from "./db"
import { matchTwoFactorStep } from "./two-factor"

/** Failed codes per account before the challenge locks. */
export const TWO_FACTOR_MAX_ATTEMPTS = 5
/** How long the challenge stays locked after the last allowed failure. */
export const TWO_FACTOR_LOCK_MS = 15 * 60 * 1000

export type TwoFactorCheckResult =
  | { ok: true; step: number }
  | { ok: false; status: 400 | 429; error: string; retryAfterSeconds?: number }

const lockedResult = (until: Date, now: number): TwoFactorCheckResult => ({
  ok: false,
  status: 429,
  error: "Too many invalid codes. Try again later.",
  retryAfterSeconds: Math.max(1, Math.ceil((until.getTime() - now) / 1000)),
})

/**
 * Checks a TOTP code for an account, with the attempt limit and replay guard:
 *
 * - While the account's challenge is locked every code is refused (429).
 * - Each check first takes an attempt slot; the slot after the fifth locks
 *   the challenge for 15 minutes, so parallel requests get no extra guesses.
 * - A valid code is accepted only if its time step is newer than the last
 *   accepted one; that resets the counter.
 *
 * `requireEnabled` is false only for the setup step that turns 2FA on with
 * the freshly generated secret.
 */
export const checkTwoFactorCode = async (
  discordId: string,
  code: unknown,
  options: { requireEnabled: boolean },
): Promise<TwoFactorCheckResult> => {
  const now = Date.now()
  const state = await getTwoFactorAttemptState(discordId)
  if (!state?.secret || (options.requireEnabled && !state.enabled)) {
    return { ok: false, status: 400, error: "Two-factor authentication is not set up for this account." }
  }
  if (state.lockedUntil && state.lockedUntil.getTime() > now) {
    return lockedResult(state.lockedUntil, now)
  }

  const attempt = await reserveTwoFactorAttempt(discordId, new Date(now))
  if (attempt === null) {
    return { ok: false, status: 400, error: "Invalid verification code." }
  }
  if (attempt > TWO_FACTOR_MAX_ATTEMPTS) {
    const until = new Date(now + TWO_FACTOR_LOCK_MS)
    await lockTwoFactor(discordId, until)
    return lockedResult(until, now)
  }

  const step = matchTwoFactorStep(state.secret, typeof code === "string" ? code : "", now)
  if (step !== null && (await consumeTwoFactorStep(discordId, step))) {
    return { ok: true, step }
  }

  if (attempt >= TWO_FACTOR_MAX_ATTEMPTS) {
    await lockTwoFactor(discordId, new Date(now + TWO_FACTOR_LOCK_MS))
  }
  return { ok: false, status: 400, error: "Invalid verification code." }
}

/** Response init for a failed check: status and, when locked, Retry-After. */
export const twoFactorFailureInit = (result: Extract<TwoFactorCheckResult, { ok: false }>): ResponseInit => ({
  status: result.status,
  ...(result.retryAfterSeconds ? { headers: { "Retry-After": String(result.retryAfterSeconds) } } : {}),
})
