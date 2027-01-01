/** What a wrong code leads to. */
import { lockTwoFactor, revokeSessionByHash } from "../db"
import { sessionEnded, alertOwner, type TwoFactorCheckResult } from "./answers"
import {
  TWO_FACTOR_CONSECUTIVE_MAX,
  TWO_FACTOR_SESSION_MAX_ATTEMPTS,
  TWO_FACTOR_WINDOW_MS,
  TWO_FACTOR_BACKOFF_FROM,
  TWO_FACTOR_ACCOUNT_MAX_ATTEMPTS,
  twoFactorBackoffMs,
} from "./limits"

type WrongCode = {
  discordId: string
  now: number
  accountAttempt: number
  consecutive: number
  loginAlerts: boolean
  sessionHash: string | null
  sessionAttempt: number
}

/** Locks, tells the owner and ends the session, each at its limit. */
export const wrongCode = async ({ discordId, now, accountAttempt, consecutive, loginAlerts, sessionHash, sessionAttempt }: WrongCode): Promise<TwoFactorCheckResult> => {
  const windowFull = accountAttempt >= TWO_FACTOR_ACCOUNT_MAX_ATTEMPTS
  const lockMs = Math.max(twoFactorBackoffMs(consecutive), windowFull ? TWO_FACTOR_WINDOW_MS : 0)
  if (lockMs > 0) {
    await lockTwoFactor(discordId, new Date(now + lockMs))
  }
  if (consecutive === TWO_FACTOR_BACKOFF_FROM) await alertOwner(discordId, "backoff", loginAlerts)
  if (consecutive === TWO_FACTOR_CONSECUTIVE_MAX) await alertOwner(discordId, "hard-lock", loginAlerts)
  if (sessionHash && sessionAttempt >= TWO_FACTOR_SESSION_MAX_ATTEMPTS) {
    await revokeSessionByHash(discordId, sessionHash)
    return sessionEnded()
  }
  return { ok: false, status: 400, error: "Invalid verification code." }
}
