/** Settings of a server. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { defaultServerFeatureSettings, withDefaults, type ServerFeatureSettings } from "../server-settings"
import { normalizeTierId, type MembershipTier } from "../memberships"
import { getPool } from "./shared"
import { asJsonObject } from "./json"
import { runningPlan } from "./plans"

export const getServerSettings = async (guildId: string): Promise<ServerFeatureSettings> => {
  try {
    const db = getPool()
    if (!db) {
      return { ...defaultServerFeatureSettings }
    }

    const record = await db.serverSetting.findUnique({
      where: { guildId },
    })

    if (!record) {
      return { ...defaultServerFeatureSettings }
    }

    return withDefaults(asJsonObject<ServerFeatureSettings>(record.settings))
  } catch (error) {
    logDbError("[VectoBeat] Failed to load server settings:", error)
    return { ...defaultServerFeatureSettings }
  }
}

export type GuildServerSettingsRecord = {
  guildId: string
  discordId: string
  updatedAt: string
  settings: ServerFeatureSettings
}

export const listGuildServerSettings = async (): Promise<GuildServerSettingsRecord[]> => {
  try {
    const db = getPool()
    if (!db) {
      return []
    }

    const records = await db.serverSetting.findMany({
      select: {
        guildId: true,
        discordId: true,
        settings: true,
        updatedAt: true,
      },
    })

    return records.map((record) => ({
      guildId: record.guildId,
      discordId: record.discordId,
      updatedAt: record.updatedAt.toISOString(),
      settings: withDefaults(asJsonObject<ServerFeatureSettings>(record.settings)),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to list server settings:", error)
    return []
  }
}

export const listActiveSubscriptionTiers = async (): Promise<Map<string, MembershipTier>> => {
  const result = new Map<string, MembershipTier>()
  try {
    const db = getPool()
    if (!db) {
      return result
    }
    const records = await db.subscription.findMany({
      where: runningPlan(),
      select: { guildId: true, tier: true },
    })
    records.forEach((record) => {
      result.set(record.guildId, normalizeTierId(record.tier))
    })
    return result
  } catch (error) {
    logDbError("[VectoBeat] Failed to list active subscription tiers:", error)
    return result
  }
}

export const updateServerSettings = async (
  guildId: string,
  discordId: string,
  updates: Partial<ServerFeatureSettings>,
): Promise<ServerFeatureSettings> => {
  const merged = { ...(await getServerSettings(guildId)), ...updates }

  try {
    const db = getPool()
    if (!db) {
      return merged
    }

    await db.serverSetting.upsert({
      where: { guildId },
      update: {
        discordId,
        settings: merged as unknown as Prisma.JsonObject,
      },
      create: {
        guildId,
        discordId,
        settings: merged as unknown as Prisma.JsonObject,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to update server settings:", error)
  }

  return merged
}
