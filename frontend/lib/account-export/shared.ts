/** What several files here share. */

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
