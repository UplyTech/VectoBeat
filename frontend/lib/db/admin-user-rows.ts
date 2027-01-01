/** Reads what belongs to the people in the list of the team, one query per table. */
import type { getPool } from "./shared"

type Db = NonNullable<ReturnType<typeof getPool>>

export const loadAdminUserRows = async (db: Db, ids: string[]) => {
  const [contacts, roles, security, settings, privacy, preferences, notifications, botSettings, sessions, loginEvents, linkedAccounts] = await Promise.all([
    db.userContact.findMany({
      where: { discordId: { in: ids } },
      select: { discordId: true, email: true, phone: true, stripeCustomerId: true, createdAt: true, updatedAt: true },
    }),
    db.userRole.findMany({
      where: { discordId: { in: ids } },
      select: { discordId: true, role: true, createdAt: true, updatedAt: true },
    }),
    db.userSecurity.findMany({
      where: { discordId: { in: ids } },
      select: {
        discordId: true,
        twoFactorEnabled: true,
        loginAlerts: true,
        backupCodesRemaining: true,
        activeSessions: true,
        lastPasswordChange: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db.userProfileSetting.findMany({
      where: { discordId: { in: ids } },
      select: {
        discordId: true,
        handle: true,
        profileName: true,
        headline: true,
        bio: true,
        location: true,
        website: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db.userPrivacy.findMany({
      where: { discordId: { in: ids } },
      select: {
        discordId: true,
        profilePublic: true,
        searchVisibility: true,
        analyticsOptIn: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db.userPreference.findMany({
      where: { discordId: { in: ids } },
      select: {
        discordId: true,
        emailUpdates: true,
        productUpdates: true,
        weeklyDigest: true,
        smsAlerts: true,
        preferredLanguage: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db.userNotification.findMany({
      where: { discordId: { in: ids } },
      select: {
        discordId: true,
        maintenanceAlerts: true,
        downtimeAlerts: true,
        releaseNotes: true,
        securityNotifications: true,
        betaProgram: true,
        communityEvents: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db.userBotSetting.findMany({
      where: { discordId: { in: ids } },
      select: {
        discordId: true,
        autoJoinVoice: true,
        announceTracks: true,
        djMode: true,
        normalizeVolume: true,
        defaultVolume: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db.userSession.findMany({
      where: { discordId: { in: ids } },
      orderBy: { lastActive: "desc" },
      // Data minimisation: the staff overview gets no IP and no location
      // of sessions; those are only in the audited login-events route.
      select: {
        discordId: true,
        userAgent: true,
        createdAt: true,
        lastActive: true,
      },
    }),
    // M9: the staff overview shows only when someone last signed in. IP,
    // place and browser come from the audited admin login-events route.
    db.userLoginEvent.findMany({
      where: { discordId: { in: ids } },
      orderBy: { createdAt: "desc" },
      select: {
        discordId: true,
        notified: true,
        createdAt: true,
      },
    }),
    db.userLinkedAccount.findMany({
      where: { discordId: { in: ids } },
      select: { discordId: true, provider: true, handle: true, createdAt: true },
    }),
  ])
  return { contacts, roles, security, settings, privacy, preferences, notifications, botSettings, sessions, loginEvents, linkedAccounts }
}

export type AdminUserRows = Awaited<ReturnType<typeof loadAdminUserRows>>
