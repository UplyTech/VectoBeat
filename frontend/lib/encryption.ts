import crypto from "crypto"

/** AES-256 key from a secret string (SHA-256, as for DATA_ENCRYPTION_KEY). */
export const deriveEncryptionKey = (secret: string) => crypto.createHash("sha256").update(secret).digest()

const keyMaterial = process.env.DATA_ENCRYPTION_KEY ? deriveEncryptionKey(process.env.DATA_ENCRYPTION_KEY) : null

export const isEncryptionAvailable = Boolean(keyMaterial)

const encryptBuffer = (value: Buffer, key: Buffer | null = keyMaterial) => {
  if (!key) {
    return null
  }

  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)

  const encrypted = Buffer.concat([cipher.update(value), cipher.final()]).toString("base64")
  const authTag = cipher.getAuthTag().toString("base64")

  return {
    payload: encrypted,
    iv: iv.toString("base64"),
    tag: authTag,
  }
}

const decryptBuffer = (payload: string, iv: string, tag: string, key: Buffer | null = keyMaterial) => {
  if (!key) {
    return null
  }

  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"))
    decipher.setAuthTag(Buffer.from(tag, "base64"))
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

/** encryptText with an explicit key (AES-256-GCM, random 96-bit IV). */
export const encryptTextWithKey = (text: string, key: Buffer) => encryptBuffer(Buffer.from(text, "utf8"), key)

/** decryptText with an explicit key; null when the tag does not verify. */
export const decryptTextWithKey = (data: { payload: string; iv: string; tag: string }, key: Buffer) => {
  const decrypted = decryptBuffer(data.payload, data.iv, data.tag, key)
  return decrypted ? decrypted.toString("utf8") : null
}
