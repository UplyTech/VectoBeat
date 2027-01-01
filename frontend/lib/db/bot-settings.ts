/** Settings a person has given the bot. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

interface BotSettings {
  autoJoinVoice: boolean
  announceTracks: boolean
  djMode: boolean
  normalizeVolume: boolean
  defaultVolume: number
}

const botSettingsDefaults: BotSettings = {
  autoJoinVoice: true,
  announceTracks: true,
  djMode: false,
  normalizeVolume: true,
  defaultVolume: 70,
}

export const getBotSettings = async (discordId: string): Promise<BotSettings> => {
  try {
    const db = getPool()
    if (!db) {
      return botSettingsDefaults
    }

    const row = await db.userBotSetting.findUnique({
      where: { discordId },
    })

    if (!row) {
      return botSettingsDefaults
    }

    return {
      autoJoinVoice: row.autoJoinVoice ?? botSettingsDefaults.autoJoinVoice,
      announceTracks: row.announceTracks ?? botSettingsDefaults.announceTracks,
      djMode: row.djMode ?? botSettingsDefaults.djMode,
      normalizeVolume: row.normalizeVolume ?? botSettingsDefaults.normalizeVolume,
      defaultVolume: row.defaultVolume ?? botSettingsDefaults.defaultVolume,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load bot settings:", error)
    return botSettingsDefaults
  }
}

export const updateBotSettings = async (discordId: string, updates: Partial<BotSettings>): Promise<BotSettings> => {
  const merged = { ...(await getBotSettings(discordId)), ...updates }

  try {
    const db = getPool()
    if (!db) {
      return merged
    }

    await db.userBotSetting.upsert({
      where: { discordId },
      update: {
        autoJoinVoice: merged.autoJoinVoice,
        announceTracks: merged.announceTracks,
        djMode: merged.djMode,
        normalizeVolume: merged.normalizeVolume,
        defaultVolume: merged.defaultVolume,
      },
      create: {
        discordId,
        autoJoinVoice: merged.autoJoinVoice,
        announceTracks: merged.announceTracks,
        djMode: merged.djMode,
        normalizeVolume: merged.normalizeVolume,
        defaultVolume: merged.defaultVolume,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to update bot settings:", error)
  }

  return merged
}
