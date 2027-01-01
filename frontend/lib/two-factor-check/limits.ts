/** How many wrong codes are allowed. */
import type { TwoFactorCheckResult } from "./answers"

/** Failed codes a session (pending or active) may send before it is revoked. */
export const TWO_FACTOR_SESSION_MAX_ATTEMPTS = 5

/** Failed codes per account and window, over all sessions, before the account's challenge locks. */
export const TWO_FACTOR_ACCOUNT_MAX_ATTEMPTS = 20

/** Window of the account limit, and how long the lock lasts. */
export const TWO_FACTOR_WINDOW_MS = 15 * 60 * 1000

/** From this many failures in a row, every further failure locks the account with exponential backoff (R6-1). */
export const TWO_FACTOR_BACKOFF_FROM = 10

/** Longest backoff lock. */
export const TWO_FACTOR_BACKOFF_MAX_MS = 24 * 60 * 60 * 1000

/**
 * Failures in a row after which new sign-ins cannot check codes at all
 * (NIST SP 800-63B 5.2.2: at most 100). Lifted only by the owner from a
 * confirmed session with a valid code, or by staff.
 */
export const TWO_FACTOR_CONSECUTIVE_MAX = 100

/** Backoff lock after the n-th failure in a row: 15 min, 30 min, 1 h, ... up to 24 h. */
export const twoFactorBackoffMs = (consecutive: number) =>
  consecutive < TWO_FACTOR_BACKOFF_FROM
    ? 0
    : Math.min(TWO_FACTOR_WINDOW_MS * 2 ** Math.min(consecutive - TWO_FACTOR_BACKOFF_FROM, 20), TWO_FACTOR_BACKOFF_MAX_MS)

/** Response init for a failed check: status and, when locked, Retry-After. */
export const twoFactorFailureInit = (result: Extract<TwoFactorCheckResult, { ok: false }>): ResponseInit => ({
  status: result.status,
  ...(result.retryAfterSeconds ? { headers: { "Retry-After": String(result.retryAfterSeconds) } } : {}),
})
