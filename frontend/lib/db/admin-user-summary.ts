/** One person in the list of the team. */
import type { UserRole } from "./roles"

export type AdminUserSummary = {
  id: string
  username: string | null
  displayName: string | null
  email: string | null
  phone: string | null
  avatarUrl: string | null
  guildCount: number
  lastSeen: string
  role: UserRole
  twoFactorEnabled: boolean
  handle: string | null
  profileName: string | null
  headline: string | null
  bio: string | null
  location: string | null
  website: string | null
  profilePublic: boolean
  profileCreatedAt?: string | null
  profileUpdatedAt?: string | null
  welcomeSentAt?: string | null
  contactCreatedAt?: string | null
  contactUpdatedAt?: string | null
  stripeCustomerId?: string | null
  preferences?: {
    emailUpdates: boolean
    productUpdates: boolean
    weeklyDigest: boolean
    smsAlerts: boolean
    preferredLanguage: string
    createdAt?: string | null
    updatedAt?: string | null
  }
  notifications?: {
    maintenanceAlerts: boolean
    downtimeAlerts: boolean
    releaseNotes: boolean
    securityNotifications: boolean
    betaProgram: boolean
    communityEvents: boolean
    createdAt?: string | null
    updatedAt?: string | null
  }
  privacy?: {
    profilePublic: boolean
    searchVisibility: boolean
    analyticsOptIn: boolean
    createdAt?: string | null
    updatedAt?: string | null
  }
  security?: {
    twoFactorEnabled: boolean
    loginAlerts: boolean
    backupCodesRemaining: number
    activeSessions: number
    lastPasswordChange?: string | null
    createdAt?: string | null
    updatedAt?: string | null
  }
  botSettings?: {
    autoJoinVoice: boolean
    announceTracks: boolean
    djMode: boolean
    normalizeVolume: boolean
    defaultVolume: number
    createdAt?: string | null
    updatedAt?: string | null
  }
  roleCreatedAt?: string | null
  roleUpdatedAt?: string | null
  sessionInfo?: {
    count: number
    lastActive?: string | null
    lastUserAgent?: string | null
  }
  lastLogin?: {
    createdAt: string
    ipAddress?: string | null
    userAgent?: string | null
    location?: string | null
    notified: boolean
  } | null
  linkedAccounts?: Array<{ provider: string; handle: string; createdAt: string }>
}
