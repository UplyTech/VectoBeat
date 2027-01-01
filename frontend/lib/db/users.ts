/** People who have signed in with Discord. */
import { encryptJson, isEncryptionAvailable } from "../encryption"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { getDecryptedProfilePayload } from "./stored-profiles"
import { deriveUserApiKey } from "./secrets"

export interface UserProfilePayload {
  id: string
  username: string
  displayName?: string | null
  discriminator?: string
  email?: string | null
  phone?: string | null
  avatar?: string | null
  avatarUrl?: string | null
  guilds?: Array<{
    id: string
    name: string
    icon?: string | null
    owner?: boolean
    permissions?: string
    isAdmin?: boolean
    hasBot?: boolean
  }>
  /** When Discord last said which servers these are and with which rights. */
  guildsAt?: string
  apiKey?: string
}

export const persistUserProfile = async (payload: UserProfilePayload) => {
  try {
    const db = getPool()
    if (!db || !isEncryptionAvailable) {
      return
    }

    const existingPayload = await getDecryptedProfilePayload(payload.id)
    const apiKey = existingPayload?.apiKey || deriveUserApiKey(payload.id)
    const nextPayload: UserProfilePayload = { ...payload, apiKey }

    const encrypted = encryptJson(nextPayload)
    if (!encrypted) {
      return
    }

    await db.userProfile.upsert({
      where: { discordId: payload.id },
      update: {
        encryptedPayload: encrypted.payload,
        iv: encrypted.iv,
        authTag: encrypted.tag,
        guildCount: payload.guilds?.length ?? 0,
        lastSeen: new Date(),
        username: payload.username?.toLowerCase() ?? undefined,
        displayName: payload.displayName ?? payload.username ?? undefined,
        avatarUrl: payload.avatarUrl ?? undefined,
      },
      create: {
        discordId: payload.id,
        encryptedPayload: encrypted.payload,
        iv: encrypted.iv,
        authTag: encrypted.tag,
        guildCount: payload.guilds?.length ?? 0,
        lastSeen: new Date(),
        welcomeSentAt: null,
        username: payload.username?.toLowerCase() ?? null,
        displayName: payload.displayName ?? payload.username ?? null,
        avatarUrl: payload.avatarUrl ?? null,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to persist user profile:", error)
  }
}

/** Servers and rights as Discord has them now. Everything else of the profile stays. */
export const saveUserGuilds = async (discordId: string, guilds: UserProfilePayload["guilds"]) => {
  const db = getPool()
  const payload = await getDecryptedProfilePayload(discordId)
  const encrypted = db && payload && encryptJson({ ...payload, guilds, guildsAt: new Date().toISOString() })
  if (!encrypted) return
  await db.userProfile.update({
    where: { discordId },
    data: { encryptedPayload: encrypted.payload, iv: encrypted.iv, authTag: encrypted.tag, guildCount: guilds?.length ?? 0 },
  })
}
