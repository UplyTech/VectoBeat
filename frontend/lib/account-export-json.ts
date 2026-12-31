/**
 * Machine-readable data export (Art. 20 GDPR; review M3). Same data as the
 * PDF, as JSON.
 *
 * Allowlist (security review S11): each section of getFullUserData maps to
 * its Prisma model, and only the fields listed in EXPORT_FIELDS leave the
 * server. A new column is not exported until someone adds it here; the test
 * ties every column of these models to either EXPORT_FIELDS or
 * WITHHELD_FIELDS. Free-form JSON values (settings, metadata, attachments)
 * are additionally cleaned of secret-looking keys.
 */
const SECRET_KEY = /secret|hash|token|^password|encrypted|^iv$|^authTag$|apiKey|privateKey|credential/i

/** Section of getFullUserData -> Prisma model. */
export const EXPORT_SECTIONS = {
  profile: "UserProfile",
  contact: "UserContact",
  role: "UserRole",
  security: "UserSecurity",
  settings: "UserProfileSetting",
  privacy: "UserPrivacy",
  preferences: "UserPreference",
  notifications: "UserNotification",
  botSettings: "UserBotSetting",
  sessions: "UserSession",
  loginEvents: "UserLoginEvent",
  linkedAccounts: "UserLinkedAccount",
  subscriptions: "Subscription",
  blogComments: "BlogComment",
  blogReactionVotes: "BlogReactionVote",
  supportThreads: "ContactMessageThread",
  serverSettings: "ServerSetting",
  userBackupCodes: "UserBackupCode",
  successPodRequests: "SuccessPodRequest",
  passwordHistory: "UserPasswordHistory",
} as const

type ModelName = (typeof EXPORT_SECTIONS)[keyof typeof EXPORT_SECTIONS]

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
const GUILD_FIELDS = ["id", "name", "hasBot", "isAdmin"]

const toPlain = (value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "bigint") return value.toString()
  if (value && typeof value === "object") {
    const maybeDecimal = value as { toFixed?: unknown; constructor?: { name?: string } }
    if (typeof maybeDecimal.toFixed === "function" && maybeDecimal.constructor?.name === "Decimal") return String(value)
  }
  return value
}

/** Cleans free-form JSON values (settings, metadata) of secret-looking keys. */
export const redactSecrets = (value: unknown): unknown => {
  const plain = toPlain(value)
  if (plain !== value) return plain
  if (Array.isArray(value)) return value.map(redactSecrets)
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY.test(key)) continue
      out[key] = redactSecrets(entry)
    }
    return out
  }
  return value
}

const pick = (row: unknown, fields: readonly string[]): unknown => {
  if (!row || typeof row !== "object") return row ?? null
  const source = row as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const field of fields) {
    if (field in source) out[field] = redactSecrets(source[field])
  }
  return out
}

/** Only the allowlisted fields of each known section; unknown sections are dropped. */
export const pickExportFields = (userData: Record<string, unknown>) => {
  const out: Record<string, unknown> = {}
  for (const [section, model] of Object.entries(EXPORT_SECTIONS) as Array<[string, ModelName]>) {
    if (!(section in userData)) continue
    const value = userData[section]
    const fields = EXPORT_FIELDS[model]
    out[section] = Array.isArray(value) ? value.map((row) => pick(row, fields)) : pick(value, fields)
  }
  return out
}

const pickDiscordProfile = (profile: unknown) => {
  if (!profile || typeof profile !== "object") return null
  const picked = pick(profile, DISCORD_PROFILE_FIELDS) as Record<string, unknown>
  if (Array.isArray(picked.guilds)) picked.guilds = picked.guilds.map((guild) => pick(guild, GUILD_FIELDS))
  return picked
}

export const buildJsonExport = (
  discordId: string,
  userData: Record<string, unknown>,
  storedProfile: unknown,
  now: Date = new Date(),
) => ({
  format: "vectobeat-data-export",
  version: 2,
  generatedAt: now.toISOString(),
  discordId,
  account: pickExportFields(userData),
  discordProfile: pickDiscordProfile(storedProfile),
})
