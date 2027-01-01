/** Keys of people and of the API: derived, packed and compared. */
import crypto from "crypto"
import { decryptText, encryptText } from "../encryption"
import { logSecurityError } from "../utils/error-handling"
import { matchesSecret } from "../api-auth"

const USER_API_KEY_SECRET = (() => {
  const raw = crypto.randomBytes(32).toString("hex")
  const encrypted = encryptText(raw)
  if (!encrypted) {
    throw new Error("DATA_ENCRYPTION_KEY is required for secure API key derivation.")
  }
  return raw
})()

const USER_API_KEY_PREFIX = "vbk_"

export const deriveUserApiKey = (discordId: string) => {
  const hmac = crypto.createHmac("sha256", USER_API_KEY_SECRET)
  hmac.update(`user:${discordId}`)
  const digest = hmac.digest("hex").slice(0, 24)
  return `${USER_API_KEY_PREFIX}${discordId}_${digest}`
}

const parseUserApiKey = (apiKey: string | null | undefined) => {
  if (!apiKey || !apiKey.startsWith(USER_API_KEY_PREFIX)) return null
  const [, rest] = apiKey.split(USER_API_KEY_PREFIX)
  if (!rest) return null
  const [discordId, signature] = rest.split("_")
  if (!discordId || !signature) return null
  return { discordId, signature }
}

export const verifyUserApiKey = (apiKey: string | null | undefined, expectedDiscordId: string) => {
  const parsed = parseUserApiKey(apiKey)
  if (!parsed || parsed.discordId !== expectedDiscordId) return false
  // Constant-time comparison: the response time must not reveal how much of the signature matched.
  return matchesSecret(apiKey ?? "", [deriveUserApiKey(expectedDiscordId)])
}

export const normalizeApiKeyType = (value: string) => value.trim().toLowerCase()
const hashSecretValue = (value: string) => crypto.createHash("sha256").update(value).digest("hex")
export const API_CREDENTIAL_ACTIVE = "active" as const
export const API_CREDENTIAL_DISABLED = "disabled" as const

export const packSecretValue = (value: string) => {
  const encrypted = encryptText(value)
  if (encrypted) {
    return { encryptedValue: encrypted.payload, iv: encrypted.iv, authTag: encrypted.tag, valueHash: hashSecretValue(value) }
  }
  throw new Error("Encryption failed. DATA_ENCRYPTION_KEY might be invalid or missing.")
}

export const unpackSecretValue = (record: { encryptedValue: string; iv: string; authTag: string }) => {
  if (!record.encryptedValue || !record.iv || !record.authTag) {
    logSecurityError("[SECURITY] Missing encrypted secret fields.")
    return null
  }
  if (record.iv === "__plain__" && record.authTag === "__plain__") {
    logSecurityError("[SECURITY] Insecure stored value detected and rejected. Rotation required.")
    return null
  }
  const decrypted = decryptText({ payload: record.encryptedValue, iv: record.iv, tag: record.authTag })
  if (decrypted === null) {
    logSecurityError("[SECURITY] Failed to decrypt stored secret value.")
    return null
  }
  return decrypted
}
