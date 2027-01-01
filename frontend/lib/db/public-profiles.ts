/** Profiles as everybody sees them. */
import { normalizeSlug } from "../utils/normalization"
import { logError as logDbError } from "../utils/error-handling"
import { getKnownBotGuilds } from "../bot-status"
import { getPool } from "./shared"
import { ensureProfileSettings, getProfileBase } from "./profile-settings"
import { getUserPrivacy } from "./privacy"
import { getDecryptedProfilePayload } from "./stored-profiles"
import { getLinkedAccounts } from "./linked-accounts"
import { getUserRole } from "./roles"

export const getPublicProfileBySlug = async (slug: string) => {
  const db = getPool()
  if (!db) return null
  const normalized = normalizeSlug(slug)
  if (!normalized) return null

  let targetDiscordId: string | null = null

  const handleMatch = await db.userProfileSetting.findUnique({
    where: { handle: normalized },
  })

  if (handleMatch) {
    targetDiscordId = handleMatch.discordId
  } else {
    const profileMatch = await db.userProfile.findFirst({
      where: {
        OR: [{ discordId: slug }, { username: normalized }],
      },
      select: { discordId: true },
    })
    if (profileMatch) {
      targetDiscordId = profileMatch.discordId
      await ensureProfileSettings(profileMatch.discordId, normalized)
    }
  }

  if (!targetDiscordId) {
    return null
  }

  const privacy = await getUserPrivacy(targetDiscordId)
  if (!privacy.profilePublic) {
    return { restricted: true }
  }

  const base = await getProfileBase(targetDiscordId)
  const settings = await ensureProfileSettings(targetDiscordId, base.username ?? undefined)
  const decrypted = await getDecryptedProfilePayload(targetDiscordId)

  const botPresence = await getKnownBotGuilds()

  const rawGuilds = Array.isArray(decrypted?.guilds) ? decrypted.guilds : []
  const guilds = rawGuilds.map((guild) => ({
    ...guild,
    hasBot: guild.id && botPresence ? botPresence.has(guild.id) : Boolean(guild.hasBot),
  }))

  const adminFull = guilds.filter(
    (guild): guild is { id: string; name: string; hasBot: boolean; isAdmin: boolean } =>
      Boolean(guild?.isAdmin && guild?.id && guild?.name),
  )
  const memberOnly = guilds.filter(
    (guild): guild is { id: string; name: string; hasBot: boolean; isAdmin: boolean } =>
      Boolean(guild && !guild.isAdmin && guild.id && guild.name),
  )
  const activeBotGuilds = guilds.filter(
    (guild): guild is { id: string; name: string; hasBot: boolean; isAdmin: boolean } =>
      Boolean(guild?.id && guild?.name && guild?.hasBot && guild?.isAdmin),
  )
  const membershipCount = guilds.length || base.guildCount || 0
  const botGuildCount = activeBotGuilds.length
  const totalGuildCount = membershipCount
  const formatGuild = (guild: { id: string; name: string; hasBot?: boolean; isAdmin?: boolean }) => ({
    id: guild.id,
    name: guild.name,
    hasBot: Boolean(guild.hasBot),
    isAdmin: Boolean(guild.isAdmin),
  })
  const linkedAccounts = await getLinkedAccounts(targetDiscordId)

  return {
    discordId: targetDiscordId,
    handle: settings.handle,
    role: await getUserRole(targetDiscordId),
    username: base.username,
    displayName: settings.profileName || base.displayName || base.username || "Community Member",
    headline: settings.headline,
    bio: settings.bio,
    location: settings.location,
    website: settings.website,
    avatarUrl: base.avatarUrl,
    membershipCount,
    totalGuildCount,
    adminGuildCount: adminFull.length,
    botGuildCount,
    activeGuildCount: botGuildCount,
    activeGuilds: activeBotGuilds.slice(0, 12).map(formatGuild),
    adminGuilds: adminFull.slice(0, 12).map(formatGuild),
    memberGuilds: memberOnly.slice(0, 12).map(formatGuild),
    totalGuildSamples: guilds.slice(0, 12).map(formatGuild),
    linkedAccounts,
  }
}

export const listPublicProfileSlugs = async (): Promise<Array<{ slug: string; updatedAt: Date }>> => {
  try {
    const db = getPool()
    if (!db) return []

    const privacy = await db.userPrivacy.findMany({
      where: { profilePublic: true, searchVisibility: true },
      select: { discordId: true, updatedAt: true },
    })
    if (!privacy.length) return []

    const privacyUpdatedMap = new Map(privacy.map((row) => [row.discordId, row.updatedAt]))

    const settings = await db.userProfileSetting.findMany({
      where: { discordId: { in: privacy.map((row) => row.discordId) } },
      select: { discordId: true, handle: true, updatedAt: true },
    })

    return settings
      .filter((setting) => Boolean(setting.handle))
      .map((setting) => ({
        slug: setting.handle,
        updatedAt: privacyUpdatedMap.get(setting.discordId) ?? setting.updatedAt ?? new Date(),
      }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list public profile slugs:", error)
    return []
  }
}
