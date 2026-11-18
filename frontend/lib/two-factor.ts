import { authenticator } from "otplib"
import { logError } from "./utils/error-handling"

export const TWO_FACTOR_STEP_SECONDS = 30

authenticator.options = {
  step: TWO_FACTOR_STEP_SECONDS,
  window: 1,
}

export const generateTwoFactorSecret = (label: string, issuer = "VectoBeat") => {
  const secret = authenticator.generateSecret()
  const otpauth = authenticator.keyuri(label, issuer, secret)
  return { secret, otpauth }
}

export const verifyTwoFactorToken = (secret: string, token: string) => {
  try {
    return authenticator.check(token, secret)
  } catch (error) {
    logError("2FA verification failed", error)
    return false
  }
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
    const delta = authenticator.clone({ epoch: now }).checkDelta(code, secret)
    if (typeof delta !== "number") return null
    return Math.floor(now / 1000 / TWO_FACTOR_STEP_SECONDS) + delta
  } catch (error) {
    logError("2FA verification failed", error)
    return null
  }
}
