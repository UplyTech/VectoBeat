import { createGuardrails, generateSecret, generateURI, verifySync } from "otplib"
import { logError } from "./utils/error-handling"

export const TWO_FACTOR_STEP_SECONDS = 30

/** Secrets made up to version 2.3.4 have 10 bytes and stay valid. New ones have 20. */
const guardrails = createGuardrails({ MIN_SECRET_BYTES: 10 })

export const generateTwoFactorSecret = (label: string, issuer = "VectoBeat") => {
  const secret = generateSecret()
  return { secret, otpauth: generateURI({ label, issuer, secret }) }
}

/**
 * The TOTP time step (counter) a code belongs to, or null when the code is
 * not valid within the window (one step before or after `now`). The step
 * lets the caller accept every code only once.
 */
export const matchTwoFactorStep = (secret: string, token: string, now = Date.now()): number | null => {
  const code = typeof token === "string" ? token.trim() : ""
  if (!/^\d{6}$/.test(code)) return null
  try {
    const result = verifySync({ secret, token: code, epoch: Math.floor(now / 1000), epochTolerance: TWO_FACTOR_STEP_SECONDS, guardrails })
    return result.valid && "timeStep" in result ? (result.timeStep ?? null) : null
  } catch (error) {
    logError("2FA verification failed", error)
    return null
  }
}
