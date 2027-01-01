/** AES-256-GCM with the key from COMPLIANCE_ENCRYPTION_KEY: 32 bytes, as base64 or hex. */
import crypto from "node:crypto"

export const readKey = (value) => {
  const raw = value.trim()
  const key = [Buffer.from(raw, "base64"), Buffer.from(raw, "hex")].find((bytes) => bytes.length === 32)
  if (!key) throw new Error("COMPLIANCE_ENCRYPTION_KEY must be a 32-byte base64 or hex string.")
  return key
}

export const encryptBuffer = (buffer, key) => {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()])
  const authTag = cipher.getAuthTag()
  return {
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: encrypted.toString("base64"),
  }
}
