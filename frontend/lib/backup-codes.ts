import crypto from "crypto"
import { promisify } from "util"

/**
 * Backup codes at rest (R6-12): salted scrypt, never reversible. Format
 * `scrypt$<N>$<salt>$<hash>` (base64). A code has 40 random bits (ten hex
 * characters), below the 112 bits for which NIST SP 800-63B 5.1.2.2 allows a
 * plain hash, so it gets a salted password hash; online guessing is bounded
 * by the 2FA attempt limits (lib/two-factor-check.ts).
 */
const scrypt = promisify(crypto.scrypt) as (password: string, salt: Buffer, keylen: number, options: crypto.ScryptOptions) => Promise<Buffer>

const COST = 16384
const KEY_LENGTH = 32

/** Upper case, without spaces and dashes; null when it is not a backup code. */
export const normalizeBackupCode = (input: unknown) => {
  if (typeof input !== "string") return null
  const normalized = input.replace(/[\s-]/g, "").toUpperCase()
  return /^[0-9A-F]{10}$/.test(normalized) ? normalized : null
}

export const generateBackupCode = () => crypto.randomBytes(5).toString("hex").toUpperCase()

export const hashBackupCode = async (code: string) => {
  const salt = crypto.randomBytes(16)
  const hash = await scrypt(code, salt, KEY_LENGTH, { N: COST, r: 8, p: 1 })
  return `scrypt$${COST}$${salt.toString("base64")}$${hash.toString("base64")}`
}

export const verifyBackupCodeHash = async (code: string, stored: string) => {
  const [scheme, cost, salt, hash] = stored.split("$")
  if (scheme !== "scrypt" || !salt || !hash) return false
  const expected = Buffer.from(hash, "base64")
  const actual = await scrypt(code, Buffer.from(salt, "base64"), expected.length, { N: Number(cost) || COST, r: 8, p: 1 })
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
}

/** Constant-time comparison of two codes (legacy encrypted codes). */
export const sameBackupCode = (a: string, b: string) => {
  const left = crypto.createHash("sha256").update(a).digest()
  const right = crypto.createHash("sha256").update(b).digest()
  return crypto.timingSafeEqual(left, right)
}
