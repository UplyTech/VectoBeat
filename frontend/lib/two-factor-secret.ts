import { decryptTextWithKey, deriveEncryptionKey, encryptTextWithKey } from "./encryption"

/**
 * TOTP secrets at rest (R6-10): AES-256-GCM via the helpers in
 * lib/encryption.ts, stored as `enc:v1:<iv>:<tag>:<ciphertext>` (base64) in
 * user_security.two_factor_secret.
 *
 * Key: TWO_FACTOR_ENCRYPTION_KEY, else DATA_ENCRYPTION_KEY. Reading also tries
 * DATA_ENCRYPTION_KEY, so setting TWO_FACTOR_ENCRYPTION_KEY later does not
 * lock anyone out: such values are sealed again with the new key on the
 * next read, like plaintext values from before this change.
 */
const PREFIX = "enc:v1:"

const sealingKeySource = () => process.env.TWO_FACTOR_ENCRYPTION_KEY || process.env.DATA_ENCRYPTION_KEY || ""

const readingKeySources = () =>
  [process.env.TWO_FACTOR_ENCRYPTION_KEY, process.env.DATA_ENCRYPTION_KEY].filter(
    (value, index, all): value is string => Boolean(value) && all.indexOf(value) === index,
  )

export const isSealedTwoFactorSecret = (stored: string) => stored.startsWith(PREFIX)

/** Encrypts a TOTP secret for storage. Throws without a key: never stores plaintext. */
export const sealTwoFactorSecret = (secret: string) => {
  const source = sealingKeySource()
  if (!source) {
    throw new Error("TWO_FACTOR_ENCRYPTION_KEY (or DATA_ENCRYPTION_KEY) is required to store 2FA secrets")
  }
  const sealed = encryptTextWithKey(secret, deriveEncryptionKey(source))
  if (!sealed) throw new Error("Failed to encrypt the 2FA secret")
  return `${PREFIX}${sealed.iv}:${sealed.tag}:${sealed.payload}`
}

export type OpenedTwoFactorSecret = {
  /** The usable secret, or null when the stored value cannot be decrypted. */
  secret: string | null
  /** Plaintext from before, or sealed with a key other than the current one. */
  needsReseal: boolean
}

export const openTwoFactorSecret = (stored: string): OpenedTwoFactorSecret => {
  if (!isSealedTwoFactorSecret(stored)) {
    return { secret: stored, needsReseal: true }
  }
  const [iv, tag, payload] = stored.slice(PREFIX.length).split(":")
  if (!iv || !tag || !payload) return { secret: null, needsReseal: false }
  for (const source of readingKeySources()) {
    const secret = decryptTextWithKey({ payload, iv, tag }, deriveEncryptionKey(source))
    if (secret) {
      return { secret, needsReseal: source !== sealingKeySource() }
    }
  }
  return { secret: null, needsReseal: false }
}
