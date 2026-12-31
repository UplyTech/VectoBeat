import crypto from "crypto"

/** AES-256 key from a secret string (SHA-256, as for DATA_ENCRYPTION_KEY). */
export const deriveEncryptionKey = (secret: string) => crypto.createHash("sha256").update(secret).digest()

/**
 * AES-256 key from a secret string with HKDF-SHA256 and a fixed context
 * (R7-6). Different contexts give independent keys from the same secret.
 */
export const deriveContextKey = (secret: string, context: string) =>
  Buffer.from(crypto.hkdfSync("sha256", Buffer.from(secret, "utf8"), Buffer.alloc(0), Buffer.from(context, "utf8"), 32))

/** GCM tag length in bytes; shorter tags are refused (R7-6). */
const AUTH_TAG_LENGTH = 16

const keyMaterial = process.env.DATA_ENCRYPTION_KEY ? deriveEncryptionKey(process.env.DATA_ENCRYPTION_KEY) : null

export const isEncryptionAvailable = Boolean(keyMaterial)

const encryptBuffer = (value: Buffer, key: Buffer | null = keyMaterial, aad?: string) => {
  if (!key) {
    return null
  }

  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, { authTagLength: AUTH_TAG_LENGTH })
  if (aad !== undefined) cipher.setAAD(Buffer.from(aad, "utf8"))

  const encrypted = Buffer.concat([cipher.update(value), cipher.final()]).toString("base64")
  const authTag = cipher.getAuthTag().toString("base64")

  return {
    payload: encrypted,
    iv: iv.toString("base64"),
    tag: authTag,
  }
}

const decryptBuffer = (payload: string, iv: string, tag: string, key: Buffer | null = keyMaterial, aad?: string) => {
  if (!key) {
    return null
  }

  try {
    const authTag = Buffer.from(tag, "base64")
    if (authTag.length !== AUTH_TAG_LENGTH) return null
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"), { authTagLength: AUTH_TAG_LENGTH })
    decipher.setAuthTag(authTag)
    if (aad !== undefined) decipher.setAAD(Buffer.from(aad, "utf8"))
    const decrypted = Buffer.concat([decipher.update(Buffer.from(payload, "base64")), decipher.final()])
    return decrypted
  } catch {
    return null
  }
}

export const encryptJson = (payload: unknown) => {
  const serialized = Buffer.from(JSON.stringify(payload), "utf8")
  return encryptBuffer(serialized)
}

export const decryptJson = <T>(data: { payload: string; iv: string; tag: string }): T | null => {
  const decrypted = decryptBuffer(data.payload, data.iv, data.tag)
  if (!decrypted) return null
  try {
    return JSON.parse(decrypted.toString("utf8"))
  } catch {
    return null
  }
}

export const encryptText = (text: string) => encryptBuffer(Buffer.from(text, "utf8"))

export const decryptText = (data: { payload: string; iv: string; tag: string }) => {
  const decrypted = decryptBuffer(data.payload, data.iv, data.tag)
  return decrypted ? decrypted.toString("utf8") : null
}

/** encryptText with an explicit key (AES-256-GCM, random 96-bit IV). `aad` ties the result to its place. */
export const encryptTextWithKey = (text: string, key: Buffer, aad?: string) => encryptBuffer(Buffer.from(text, "utf8"), key, aad)

/** decryptText with an explicit key; null when the tag does not verify. */
export const decryptTextWithKey = (data: { payload: string; iv: string; tag: string }, key: Buffer, aad?: string) => {
  const decrypted = decryptBuffer(data.payload, data.iv, data.tag, key, aad)
  return decrypted ? decrypted.toString("utf8") : null
}
