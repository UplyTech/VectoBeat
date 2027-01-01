/** The list of people for the team. */
import { logError as logDbError } from "../utils/error-handling"
import { indexAdminUserRows, type AdminUserIndex } from "./admin-user-index"
import { preferencesOf, notificationsOf, privacyOf, securityOf, botSettingsOf, sessionInfoOf, lastLoginOf } from "./admin-user-parts"
import { loadAdminUserRows } from "./admin-user-rows"
import type { AdminUserSummary } from "./admin-user-summary"
import { DEFAULT_ROLE, type UserRole } from "./roles"
import { getPool } from "./shared"

export type { AdminUserSummary }

type Db = NonNullable<ReturnType<typeof getPool>>

const loadProfiles = (db: Db) =>
  db.userProfile.findMany({
  take: 200,
    orderBy: { lastSeen: "desc" },
    select: {
      discordId: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      guildCount: true,
      lastSeen: true,
      welcomeSentAt: true,
      profileSettings: {
        select: {
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  })

const summaryOf = (profile: Awaited<ReturnType<typeof loadProfiles>>[number], index: AdminUserIndex): AdminUserSummary => {
  const id = profile.discordId
  const { securityMap, privacyMap, preferenceMap, notificationMap, botSettingsMap, sessionMap, loginEventMap, linkedAccountMap } = index
  const [contact, role, setting] = [index.contactMap.get(id), index.roleMap.get(id), index.settingsMap.get(id)]
  return {
    id,
    username: profile.username ?? null,
    displayName: profile.displayName ?? null,
    email: contact?.email ?? null,
    phone: contact?.phone ?? null,
    avatarUrl: profile.avatarUrl ?? null,
    guildCount: profile.guildCount,
    lastSeen: profile.lastSeen.toISOString(),
    role: (role?.role as UserRole | undefined) ?? DEFAULT_ROLE,
    roleCreatedAt: role?.createdAt?.toISOString() ?? null,
    roleUpdatedAt: role?.updatedAt?.toISOString() ?? null,
    twoFactorEnabled: Boolean(securityMap.get(id)?.twoFactorEnabled),
    handle: setting?.handle ?? null,
    profileName: setting?.profileName ?? null,
    headline: setting?.headline ?? null,
    bio: setting?.bio ?? null,
    location: setting?.location ?? null,
    website: setting?.website ?? null,
    profilePublic: Boolean(privacyMap.get(id)?.profilePublic),
    profileCreatedAt: setting?.createdAt?.toISOString() ?? null,
    profileUpdatedAt: setting?.updatedAt?.toISOString() ?? null,
    welcomeSentAt: profile.welcomeSentAt ? profile.welcomeSentAt.toISOString() : null,
    contactCreatedAt: contact?.createdAt?.toISOString() ?? null,
    contactUpdatedAt: contact?.updatedAt?.toISOString() ?? null,
    stripeCustomerId: contact?.stripeCustomerId ?? null,
    preferences: preferencesOf(preferenceMap.get(id)),
    notifications: notificationsOf(notificationMap.get(id)),
    privacy: privacyOf(privacyMap.get(id)),
    security: securityOf(securityMap.get(id)),
    botSettings: botSettingsOf(botSettingsMap.get(id)),
    sessionInfo: sessionInfoOf(sessionMap.get(id)),
    lastLogin: lastLoginOf(loginEventMap.get(id)),
    linkedAccounts:
      (linkedAccountMap.get(id) ?? []).map((row) => ({ provider: row.provider, handle: row.handle, createdAt: row.createdAt.toISOString() })),
  }
}

export const listAdminUsers = async (): Promise<AdminUserSummary[]> => {
  try {
    const db = getPool()
    if (!db) return []

    const profiles = await loadProfiles(db)
    if (!profiles.length) return []

    const ids = profiles.map((profile) => profile.discordId)

    const index = indexAdminUserRows(await loadAdminUserRows(db, ids))
    return profiles.map((profile) => summaryOf(profile, index))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list admin users:", error)
    return []
  }
}
