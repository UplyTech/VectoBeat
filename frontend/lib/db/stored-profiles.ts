/** The profile from Discord, as it was stored at the last sign-in. */
import { decryptJson, isEncryptionAvailable } from "../encryption"
import { logError as logDbError } from "../utils/error-handling"
import { getPrismaClient } from "../prisma"
import { getUserContact } from "./contacts"
import { deriveUserApiKey } from "./secrets"
import { persistUserProfile, type UserProfilePayload } from "./users"
import { getPool } from "./shared"

export type StoredUserProfile = {
  id: string
  username: string | null
  displayName: string | null
  email: string | null
  phone: string | null
  avatarUrl: string | null
  createdAt: string | null
  lastSeen: string | null
  guilds: Array<{ id: string; name: string; hasBot?: boolean; isAdmin?: boolean }>
  /** When Discord last confirmed them. lib/guild-rights.ts asks again when this is old. */
  guildsAt?: string | null
}

export const getStoredUserProfile = async (discordId: string): Promise<StoredUserProfile | null> => {
  try {
    const payload = await getDecryptedProfilePayload(discordId)
    const contact = await getUserContact(discordId)
    const profileRow = await getPrismaClient()
      ?.userProfile.findUnique({
        where: { discordId },
        select: { username: true, displayName: true, avatarUrl: true, lastSeen: true },
      })
      .catch(() => null)
    const guilds = Array.isArray(payload?.guilds) ? payload.guilds : []
    const normalizedGuilds = guilds
      .map((guild) => {
        if (!guild || typeof guild.id !== "string" || typeof guild.name !== "string") return null
        return {
          id: guild.id,
          name: guild.name,
          hasBot: Boolean(guild.hasBot),
          isAdmin: Boolean(guild.isAdmin),
        }
      })
      .filter((guild): guild is { id: string; name: string; hasBot: boolean; isAdmin: boolean } => Boolean(guild))

    if (!payload && !contact) {
      return null
    }

    return {
      id: discordId,
      username: profileRow?.username ?? payload?.username ?? null,
      displayName: profileRow?.displayName ?? payload?.displayName ?? payload?.username ?? null,
      email: contact?.email ?? payload?.email ?? null,
      phone: contact?.phone ?? payload?.phone ?? null,
      avatarUrl: profileRow?.avatarUrl ?? (payload as any)?.avatarUrl ?? null,
      createdAt: null,
      lastSeen: profileRow?.lastSeen ? profileRow.lastSeen.toISOString() : null,
      guilds: normalizedGuilds,
      guildsAt: payload?.guildsAt ?? null,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load stored user profile:", error)
    return null
  }
}

export const getUserApiKey = async (discordId: string): Promise<string | null> => {
  try {
    const payload = await getDecryptedProfilePayload(discordId)
    const key = payload?.apiKey || deriveUserApiKey(discordId)
    if (!payload?.apiKey && key) {
      // Persist the derived key back to the profile for consistency.
      await persistUserProfile({ ...(payload || { id: discordId, username: discordId }), apiKey: key })
    }
    return key
  } catch (error) {
    logDbError("[VectoBeat] Failed to resolve user api key:", error)
    return null
  }
}

export const getDecryptedProfilePayload = async (discordId: string) => {
  try {
    const db = getPool()
    if (!db || !isEncryptionAvailable) return null

    const record = await db.userProfile.findUnique({
      where: { discordId },
      select: { encryptedPayload: true, iv: true, authTag: true },
    })
    if (!record) return null

    return decryptJson<UserProfilePayload>({
      payload: record.encryptedPayload,
      iv: record.iv,
      tag: record.authTag,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to decrypt profile payload:", error)
    return null
  }
}
