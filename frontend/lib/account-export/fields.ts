/** Which values of a person go into the export, and which are kept back. */
import { EXPORT_SECTIONS } from "./shared"

export type ModelName = (typeof EXPORT_SECTIONS)[keyof typeof EXPORT_SECTIONS]

/** Fields that are exported, per model. */
export const EXPORT_FIELDS: Record<ModelName, readonly string[]> = {
  UserProfile: ["discordId", "guildCount", "lastSeen", "welcomeSentAt", "username", "displayName", "avatarUrl"],
  UserContact: ["discordId", "email", "phone", "stripeCustomerId", "createdAt", "updatedAt"],
  UserRole: ["discordId", "role", "createdAt", "updatedAt"],
  UserSecurity: [
    "discordId",
    "twoFactorEnabled",
    "loginAlerts",
    "backupCodesRemaining",
    "activeSessions",
    "lastPasswordChange",
    "twoFactorFailedAttempts",
    "twoFactorLockedUntil",
    "twoFactorSetupRequired",
    "createdAt",
    "updatedAt",
  ],
  UserProfileSetting: ["discordId", "handle", "profileName", "headline", "bio", "location", "website", "createdAt", "updatedAt"],
  UserPrivacy: ["discordId", "profilePublic", "searchVisibility", "analyticsOptIn", "createdAt", "updatedAt"],
  UserPreference: [
    "discordId",
    "emailUpdates",
    "productUpdates",
    "weeklyDigest",
    "smsAlerts",
    "preferredLanguage",
    "fullName",
    "birthDate",
    "addressCountry",
    "addressState",
    "addressCity",
    "addressStreet",
    "addressHouseNumber",
    "addressPostalCode",
    "createdAt",
    "updatedAt",
  ],
  UserNotification: [
    "discordId",
    "maintenanceAlerts",
    "downtimeAlerts",
    "releaseNotes",
    "securityNotifications",
    "betaProgram",
    "communityEvents",
    "createdAt",
    "updatedAt",
  ],
  UserBotSetting: ["discordId", "autoJoinVoice", "announceTracks", "djMode", "normalizeVolume", "defaultVolume", "createdAt", "updatedAt"],
  UserSession: ["id", "discordId", "userAgent", "ipAddress", "location", "createdAt", "lastActive", "revokedAt", "twoFactorPending"],
  UserLoginEvent: ["id", "discordId", "sessionId", "ipAddress", "userAgent", "location", "notified", "createdAt"],
  UserLinkedAccount: ["id", "discordId", "provider", "handle", "metadata", "createdAt"],
  Subscription: [
    "id",
    "discordId",
    "guildId",
    "guildName",
    "stripeCustomerId",
    "tier",
    "status",
    "monthlyPrice",
    "currentPeriodStart",
    "currentPeriodEnd",
    "createdAt",
    "updatedAt",
  ],
  BlogComment: ["id", "postIdentifier", "authorId", "author", "body", "visibility", "createdAt"],
  BlogReactionVote: ["id", "postIdentifier", "authorId", "reaction", "createdAt"],
  ContactMessageThread: ["id", "ticketId", "authorId", "authorName", "role", "body", "attachments", "createdAt"],
  ServerSetting: ["guildId", "discordId", "settings", "createdAt", "updatedAt"],
  UserBackupCode: ["id", "discordId", "usedAt", "createdAt"],
  SuccessPodRequest: [
    "id",
    "guildId",
    "guildName",
    "tier",
    "contact",
    "summary",
    "status",
    "submittedAt",
    "acknowledgedAt",
    "scheduledAt",
    "scheduledFor",
    "resolvedAt",
    "resolutionNote",
    "createdBy",
    "updatedAt",
  ],
  UserPasswordHistory: ["id", "discordId", "createdAt"],
}

/** Fields that are deliberately withheld, with the reason as a comment. */
export const WITHHELD_FIELDS: Record<ModelName, readonly string[]> = {
  UserProfile: ["encryptedPayload", "iv", "authTag"], // encrypted copy; its content is in discordProfile
  UserContact: [],
  UserRole: [],
  UserSecurity: ["twoFactorSecret", "twoFactorLastStep", "twoFactorWindowStart", "twoFactorConsecutiveFailures"], // secret and replay state
  UserProfileSetting: [],
  UserPrivacy: ["dataSharing"], // no longer used (S10)
  UserPreference: [],
  UserNotification: [],
  UserBotSetting: [],
  UserSession: ["sessionHash", "twoFactorFailedAttempts"], // session secret, internal counter
  UserLoginEvent: [],
  UserLinkedAccount: [],
  Subscription: [],
  BlogComment: [],
  BlogReactionVote: [],
  ContactMessageThread: [],
  ServerSetting: [],
  UserBackupCode: ["encryptedCode", "iv", "authTag", "codeHash"], // the codes themselves
  SuccessPodRequest: ["assignedTo", "assignedContact"], // staff data
  UserPasswordHistory: ["password"], // password hashes
}

/** Fields of the decrypted Discord profile (getStoredUserProfile). */
export const DISCORD_PROFILE_FIELDS = ["id", "username", "displayName", "email", "phone", "avatarUrl", "createdAt", "lastSeen", "guilds"] as const

export const GUILD_FIELDS = ["id", "name", "hasBot", "isAdmin"]
