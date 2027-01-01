/** The public profile: address, headline and text. */
import { generateFallbackHandle } from "../utils/normalization"
import { getPool } from "./shared"
import { PROFILE_HANDLE_MAX, PROFILE_HANDLE_MIN } from "./profile-updates"

interface UserProfileSettingRecord {
  discordId: string
  handle: string
  profileName: string | null
  headline: string | null
  bio: string | null
  location: string | null
  website: string | null
  createdAt: Date
  updatedAt: Date
}

const mapProfileSettings = (row: UserProfileSettingRecord) => ({
  discordId: row.discordId,
  handle: row.handle,
  profileName: row.profileName ?? null,
  headline: row.headline ?? "",
  bio: row.bio ?? "",
  location: row.location ?? "",
  website: row.website ?? "",
})

const profileSettingsDefaults = {
  handle: "",
  profileName: null as string | null,
  headline: "",
  bio: "",
  location: "",
  website: "",
}

export const ensureProfileSettings = async (discordId: string, usernameHint?: string | null) => {
  const db = getPool()
  if (!db) {
    return { ...profileSettingsDefaults, discordId }
  }

  const existing = await db.userProfileSetting.findUnique({
    where: { discordId },
  })
  if (existing) {
    return mapProfileSettings(existing as UserProfileSettingRecord)
  }

  let baseHandle = generateFallbackHandle(usernameHint ?? undefined, discordId)
  if (baseHandle.length > PROFILE_HANDLE_MAX) {
    baseHandle = baseHandle.slice(0, PROFILE_HANDLE_MAX)
  }
  while (baseHandle.length < PROFILE_HANDLE_MIN) {
    baseHandle = `${baseHandle}-${Math.floor(Math.random() * 1000)}`
  }

  let candidate = baseHandle
  let attempts = 0
  while (attempts < 5) {
    const conflict = await db.userProfileSetting.findUnique({ where: { handle: candidate } })
    if (!conflict) {
      break
    }
    candidate = `${baseHandle}-${Math.floor(Math.random() * 999)}`
    attempts++
  }

  const created = await db.userProfileSetting.create({
    data: {
      discordId,
      handle: candidate,
    },
  })

  return mapProfileSettings(created as UserProfileSettingRecord)
}

export const getProfileBase = async (discordId: string) => {
  const db = getPool()
  if (!db) {
    return { username: null, displayName: null, avatarUrl: null, guildCount: 0 }
  }

  const record = await db.userProfile.findUnique({
    where: { discordId },
    select: {
      username: true,
      displayName: true,
      avatarUrl: true,
      guildCount: true,
    },
  })

  return {
    username: record?.username ?? null,
    displayName: record?.displayName ?? null,
    avatarUrl: record?.avatarUrl ?? null,
    guildCount: record?.guildCount ?? 0,
  }
}

export const getAccountProfileSettings = async (discordId: string) => {
  const base = await getProfileBase(discordId)
  const settings = await ensureProfileSettings(discordId, base.username ?? undefined)

  return {
    discordId,
    handle: settings.handle,
    username: base.username,
    avatarUrl: base.avatarUrl,
    displayName: settings.profileName || base.displayName || base.username || "Community Member",
    headline: settings.headline,
    bio: settings.bio,
    location: settings.location,
    website: settings.website,
  }
}
