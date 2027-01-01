/** Everything about one person, for the team. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

export const getFullUserData = async (discordId: string) => {
  try {
    const db = getPool()
    if (!db) return null

    const [
      profile,
      contact,
      role,
      security,
      settings,
      privacy,
      preferences,
      notifications,
      botSettings,
      sessions,
      loginEvents,
      linkedAccounts,
      subscriptions,
      blogComments,
      blogReactionVotes,
      supportThreads,
      serverSettings,
      userBackupCodes,
      successPodRequests,
      passwordHistory,
    ] = await Promise.all([
      db.userProfile.findUnique({ where: { discordId } }),
      db.userContact.findUnique({ where: { discordId } }),
      db.userRole.findUnique({ where: { discordId } }),
      db.userSecurity.findUnique({ where: { discordId } }),
      db.userProfileSetting.findUnique({ where: { discordId } }),
      db.userPrivacy.findUnique({ where: { discordId } }),
      db.userPreference.findUnique({ where: { discordId } }),
      db.userNotification.findUnique({ where: { discordId } }),
      db.userBotSetting.findUnique({ where: { discordId } }),
      db.userSession.findMany({
        where: { discordId },
        orderBy: { lastActive: "desc" },
      }),
      db.userLoginEvent.findMany({
        where: { discordId },
        orderBy: { createdAt: "desc" },
        take: 50, // Limit to last 50 for the PDF to be manageable
      }),
      db.userLinkedAccount.findMany({
        where: { discordId },
        orderBy: { createdAt: "desc" },
      }),
      db.subscription.findMany({
        where: { discordId },
        orderBy: { createdAt: "desc" },
      }),
      db.blogComment.findMany({
        where: { authorId: discordId },
        orderBy: { createdAt: "desc" },
      }),
      db.blogReactionVote.findMany({
        where: { authorId: discordId },
        orderBy: { createdAt: "desc" },
      }),
      db.contactMessageThread.findMany({
        where: { authorId: discordId },
        orderBy: { createdAt: "desc" },
      }),
      db.serverSetting.findMany({
        where: { discordId },
        orderBy: { createdAt: "desc" },
      }),
      db.userBackupCode.findMany({
        where: { discordId },
        select: { id: true, createdAt: true, usedAt: true },
        orderBy: { createdAt: "desc" },
      }),
      db.successPodRequest.findMany({
        where: { createdBy: discordId },
        orderBy: { submittedAt: "desc" },
      }),
      db.userPasswordHistory.findMany({
        where: { discordId },
        orderBy: { createdAt: "desc" },
      }),
    ])

    return {
      profile,
      contact,
      role,
      security,
      settings,
      privacy,
      preferences,
      notifications,
      botSettings,
      sessions,
      loginEvents,
      linkedAccounts,
      subscriptions,
      blogComments,
      blogReactionVotes,
      supportThreads,
      serverSettings,
      userBackupCodes,
      successPodRequests,
      passwordHistory,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to fetch full user data:", error)
    return null
  }
}
