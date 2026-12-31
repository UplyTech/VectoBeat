import crypto from "crypto"

export const hashSessionToken = (token: string) => {
  return crypto.createHash("sha256").update(token).digest("hex")
}

/** Days until somebody has to sign in again. The cookie of the login ends at the same time. */
export const SESSION_DAYS = 7
