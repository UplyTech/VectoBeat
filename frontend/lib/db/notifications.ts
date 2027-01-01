/** What a person wants to hear about. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

interface UserNotificationSettings {
  maintenanceAlerts: boolean
  downtimeAlerts: boolean
  releaseNotes: boolean
  securityNotifications: boolean
  betaProgram: boolean
  communityEvents: boolean
}

const notificationDefaults: UserNotificationSettings = {
  maintenanceAlerts: true,
  downtimeAlerts: true,
  releaseNotes: true,
  securityNotifications: true,
  betaProgram: false,
  communityEvents: false,
}

export const getUserNotifications = async (discordId: string): Promise<UserNotificationSettings> => {
  try {
    const db = getPool()
    if (!db) {
      return notificationDefaults
    }

    const row = await db.userNotification.findUnique({
      where: { discordId },
    })

    if (!row) {
      return notificationDefaults
    }

    return {
      maintenanceAlerts: row.maintenanceAlerts ?? notificationDefaults.maintenanceAlerts,
      downtimeAlerts: row.downtimeAlerts ?? notificationDefaults.downtimeAlerts,
      releaseNotes: row.releaseNotes ?? notificationDefaults.releaseNotes,
      securityNotifications: row.securityNotifications ?? notificationDefaults.securityNotifications,
      betaProgram: row.betaProgram ?? notificationDefaults.betaProgram,
      communityEvents: row.communityEvents ?? notificationDefaults.communityEvents,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load notifications:", error)
    return notificationDefaults
  }
}

export const updateUserNotifications = async (
  discordId: string,
  updates: Partial<UserNotificationSettings>,
): Promise<UserNotificationSettings> => {
  const merged = { ...(await getUserNotifications(discordId)), ...updates }

  try {
    const db = getPool()
    if (!db) {
      return merged
    }

    await db.userNotification.upsert({
      where: { discordId },
      update: {
        maintenanceAlerts: merged.maintenanceAlerts,
        downtimeAlerts: merged.downtimeAlerts,
        releaseNotes: merged.releaseNotes,
        securityNotifications: merged.securityNotifications,
        betaProgram: merged.betaProgram,
        communityEvents: merged.communityEvents,
      },
      create: {
        discordId,
        maintenanceAlerts: merged.maintenanceAlerts,
        downtimeAlerts: merged.downtimeAlerts,
        releaseNotes: merged.releaseNotes,
        securityNotifications: merged.securityNotifications,
        betaProgram: merged.betaProgram,
        communityEvents: merged.communityEvents,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to update notifications:", error)
  }

  return merged
}
