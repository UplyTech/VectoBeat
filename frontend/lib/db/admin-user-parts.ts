/** The single parts of a person in the list of the team. */
import type { AdminUserIndex } from "./admin-user-index"

type RowOf<Name extends keyof AdminUserIndex> = AdminUserIndex[Name] extends Map<string, infer Row> ? Row : never

export const preferencesOf = (pref?: RowOf<"preferenceMap">) =>
  pref
    ? {
        emailUpdates: pref.emailUpdates,
        productUpdates: pref.productUpdates,
        weeklyDigest: pref.weeklyDigest,
        smsAlerts: pref.smsAlerts,
        preferredLanguage: pref.preferredLanguage,
        createdAt: pref.createdAt?.toISOString() ?? null,
        updatedAt: pref.updatedAt?.toISOString() ?? null,
      }
    : undefined

export const notificationsOf = (note?: RowOf<"notificationMap">) =>
  note
    ? {
        maintenanceAlerts: note.maintenanceAlerts,
        downtimeAlerts: note.downtimeAlerts,
        releaseNotes: note.releaseNotes,
        securityNotifications: note.securityNotifications,
        betaProgram: note.betaProgram,
        communityEvents: note.communityEvents,
        createdAt: note.createdAt?.toISOString() ?? null,
        updatedAt: note.updatedAt?.toISOString() ?? null,
      }
    : undefined

export const privacyOf = (priv?: RowOf<"privacyMap">) =>
  priv
    ? {
        profilePublic: priv.profilePublic,
        searchVisibility: priv.searchVisibility,
        analyticsOptIn: priv.analyticsOptIn,
        createdAt: priv.createdAt?.toISOString() ?? null,
        updatedAt: priv.updatedAt?.toISOString() ?? null,
      }
    : undefined

export const securityOf = (sec?: RowOf<"securityMap">) =>
  sec
    ? {
        twoFactorEnabled: sec.twoFactorEnabled,
        loginAlerts: sec.loginAlerts,
        backupCodesRemaining: sec.backupCodesRemaining,
        activeSessions: sec.activeSessions,
        lastPasswordChange: sec.lastPasswordChange?.toISOString() ?? null,
        createdAt: sec.createdAt?.toISOString() ?? null,
        updatedAt: sec.updatedAt?.toISOString() ?? null,
      }
    : undefined

export const botSettingsOf = (bot?: RowOf<"botSettingsMap">) =>
  bot
    ? {
        autoJoinVoice: bot.autoJoinVoice,
        announceTracks: bot.announceTracks,
        djMode: bot.djMode,
        normalizeVolume: bot.normalizeVolume,
        defaultVolume: bot.defaultVolume,
        createdAt: bot.createdAt?.toISOString() ?? null,
        updatedAt: bot.updatedAt?.toISOString() ?? null,
      }
    : undefined

export const sessionInfoOf = (session?: RowOf<"sessionMap">) =>
  session
    ? {
        count: session.count,
        lastActive: session.last?.lastActive?.toISOString() ?? null,
        lastUserAgent: session.last?.userAgent ?? null,
      }
    : undefined

export const lastLoginOf = (event?: RowOf<"loginEventMap">) =>
  event
    ? {
        createdAt: event.createdAt.toISOString(),
        ipAddress: null,
        userAgent: null,
        location: null,
        notified: event.notified,
      }
    : null
