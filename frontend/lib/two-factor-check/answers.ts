/** Answers when a code does not count. */
import { getUserContact } from "../db"
import { recipientLanguage } from "../email-language"
import { sendTwoFactorAlertEmail } from "../email-notifications"
import { logError } from "../utils/error-handling"

export type TwoFactorCheckResult =
  | { ok: true; step: number | null; method: "totp" | "backup" }
  | { ok: false; status: 400 | 401 | 423 | 429; error: string; retryAfterSeconds?: number }

export const lockedResult = (until: Date, now: number): TwoFactorCheckResult => ({
  ok: false,
  status: 429,
  error: "Too many invalid codes for this account. Try again later.",
  retryAfterSeconds: Math.max(1, Math.ceil((until.getTime() - now) / 1000)),
})

export const hardLockedResult = (): TwoFactorCheckResult => ({
  ok: false,
  status: 423,
  error:
    "Too many invalid codes for this account. Sign-in with a code is blocked until you confirm a code on a device that is still signed in, or support unlocks the account.",
})

export const sessionEnded = (): TwoFactorCheckResult => ({
  ok: false,
  status: 401,
  error: "Too many invalid codes. This session was ended; sign in again.",
})

/**
 * Emails the owner (R7-1) when the backoff starts and when the hard lock is
 * reached, once each, if login alerts are on. Never fails the check.
 */
export const alertOwner = async (discordId: string, kind: "backoff" | "hard-lock", loginAlerts: boolean) => {
  if (!loginAlerts) return
  try {
    const contact = await getUserContact(discordId)
    if (contact.email) await sendTwoFactorAlertEmail({ to: contact.email, kind, language: await recipientLanguage({ discordId }) })
  } catch (error) {
    logError("Failed to send the 2FA lock alert", error)
  }
}
