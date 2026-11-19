import { decryptTextWithKey, deriveContextKey, deriveEncryptionKey, encryptTextWithKey } from "./encryption"

/**
 * TOTP secrets at rest (R6-10, R7-6): AES-256-GCM via the helpers in
 * lib/encryption.ts, stored as `enc:v2:<iv>:<tag>:<ciphertext>` (base64) in
 * user_security.two_factor_secret.
 *
 * Key: TWO_FACTOR_ENCRYPTION_KEY, else DATA_ENCRYPTION_KEY, derived with
 * HKDF-SHA256 and the fixed context below (R7-6). Values from R6-10
 * (`enc:v1:`, key = SHA-256 of the secret) and plaintext from before are
 * still read and sealed again as v2 on the next read. Reading also tries
 * DATA_ENCRYPTION_KEY, so setting TWO_FACTOR_ENCRYPTION_KEY later does not
 * lock anyone out. Losing or changing the key without keeping the old one
 * readable locks every 2FA account (fail-closed): keep the old value as
 * DATA_ENCRYPTION_KEY until all secrets were read once.
 */
const PREFIX_V1 = "enc:v1:"
const PREFIX = "enc:v2:"
const KEY_CONTEXT = "vectobeat/two-factor-secret/v2"

const sealingKeySource = () => process.env.TWO_FACTOR_ENCRYPTION_KEY || process.env.DATA_ENCRYPTION_KEY || ""

const readingKeySources = () =>
  [process.env.TWO_FACTOR_ENCRYPTION_KEY, process.env.DATA_ENCRYPTION_KEY].filter(
    (value, index, all): value is string => Boolean(value) && all.indexOf(value) === index,
  )

export const isSealedTwoFactorSecret = (stored: string) => stored.startsWith(PREFIX) || stored.startsWith(PREFIX_V1)

/** Encrypts a TOTP secret for storage. Throws without a key: never stores plaintext. */
export const sealTwoFactorSecret = (secret: string) => {
  const source = sealingKeySource()
  if (!source) {
    throw new Error("TWO_FACTOR_ENCRYPTION_KEY (or DATA_ENCRYPTION_KEY) is required to store 2FA secrets")
  }
  const sealed = encryptTextWithKey(secret, deriveContextKey(source, KEY_CONTEXT))
  if (!sealed) throw new Error("Failed to encrypt the 2FA secret")
  return `${PREFIX}${sealed.iv}:${sealed.tag}:${sealed.payload}`
}

export type OpenedTwoFactorSecret = {
  /** The usable secret, or null when the stored value cannot be decrypted. */
  secret: string | null
  /** Plaintext or v1 from before, or sealed with a key other than the current one. */
  needsReseal: boolean
}

export const openTwoFactorSecret = (stored: string): OpenedTwoFactorSecret => {
  if (!isSealedTwoFactorSecret(stored)) {
    return { secret: stored, needsReseal: true }
  }
  const legacy = stored.startsWith(PREFIX_V1)
  const [iv, tag, payload] = stored.slice(legacy ? PREFIX_V1.length : PREFIX.length).split(":")
  if (!iv || !tag || !payload) return { secret: null, needsReseal: false }
  for (const source of readingKeySources()) {
    const key = legacy ? deriveEncryptionKey(source) : deriveContextKey(source, KEY_CONTEXT)
    const secret = decryptTextWithKey({ payload, iv, tag }, key)
    if (secret) {
      return { secret, needsReseal: legacy || source !== sealingKeySource() }
    }
  }
  return { secret: null, needsReseal: false }
}
