/** Changing the public profile and its address. */
import { changed } from "../site-cache"
import { Prisma } from "@prisma/client"
import { normalizeInput, normalizeWebsite, sanitizeHandle } from "../utils/normalization"
import { getPool } from "./shared"
import { getAccountProfileSettings, getProfileBase, ensureProfileSettings } from "./profile-settings"

export const PROFILE_HANDLE_MAX = 32
export const PROFILE_HANDLE_MIN = 3

/** Addresses below /profile that belong to pages of our own. */
const TAKEN_HANDLES = ["edit"]

const handleExists = async (handle: string, discordId?: string) => {
  if (TAKEN_HANDLES.includes(handle)) return true
  const db = getPool()
  if (!db) return false
  const existing = await db.userProfileSetting.findUnique({
    where: { handle },
    select: { discordId: true },
  })
  if (!existing) return false
  if (discordId && existing.discordId === discordId) {
    return false
  }
  return true
}

const resolveHandleForUpdate = async (handle: string | undefined, discordId: string) => {
  if (!handle) return undefined
  const sanitized = sanitizeHandle(handle)
  if (sanitized.length < PROFILE_HANDLE_MIN) {
    throw new Error(`Profile handle must contain at least ${PROFILE_HANDLE_MIN} alphanumeric characters.`)
  }
  if (sanitized.length > PROFILE_HANDLE_MAX) {
    throw new Error(`Profile handle must not exceed ${PROFILE_HANDLE_MAX} characters.`)
  }
  if (await handleExists(sanitized, discordId)) {
    throw new Error("This profile handle is already in use.")
  }
  return sanitized
}

export const updateAccountProfileSettings = async (
  discordId: string,
  updates: {
    displayName?: string | null
    headline?: string | null
    bio?: string | null
    location?: string | null
    website?: string | null
    handle?: string | null
  },
) => {
  const db = getPool()
  if (!db) {
    return getAccountProfileSettings(discordId)
  }

  const base = await getProfileBase(discordId)
  const existing = await ensureProfileSettings(discordId, base.username ?? undefined)

  const nextHandle =
    updates.handle !== undefined && updates.handle !== null
      ? await resolveHandleForUpdate(updates.handle, discordId)
      : undefined

  const payload: Prisma.UserProfileSettingUpdateInput = {
    profileName:
      updates.displayName === undefined ? (existing.profileName || null) : normalizeInput(updates.displayName, 80),
    headline: updates.headline === undefined ? (existing.headline || null) : normalizeInput(updates.headline, 120),
    bio: updates.bio === undefined ? (existing.bio || null) : normalizeInput(updates.bio, 2000),
    location: updates.location === undefined ? (existing.location || null) : normalizeInput(updates.location, 120),
    website:
      updates.website === undefined ? (existing.website || null) : normalizeWebsite(updates.website) || null,
  }

  if (nextHandle) {
    payload.handle = nextHandle
  }

  await db.userProfileSetting.update({
    where: { discordId },
    data: payload,
  })

  if (updates.displayName) {
    await db.userProfile.update({
      where: { discordId },
      data: { displayName: updates.displayName },
    })
    changed("profiles", "forum", "community")
  }

  return getAccountProfileSettings(discordId)
}
