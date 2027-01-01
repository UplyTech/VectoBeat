/** Reported failures. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "../server-settings"
import { getPool } from "./shared"

export type IncidentMirrorRecord = {
  id: string
  sourceGuildId: string
  targetLabel: string
  tier: string | null
  createdBy: string | null
  createdAt: string
  settings: ServerFeatureSettings
}

export const createIncidentMirror = async (payload: {
  sourceGuildId: string
  targetLabel?: string
  settings: ServerFeatureSettings
  tier?: string | null
  createdBy?: string | null
}): Promise<IncidentMirrorRecord | null> => {
  const targetLabel = (payload.targetLabel || "staging").trim().toLowerCase() || "staging"
  try {
    const db = getPool()
    if (!db) return null
    const record = await db.incidentMirror.create({
      data: {
        sourceGuildId: payload.sourceGuildId,
        targetLabel,
        tier: payload.tier ?? null,
        createdBy: payload.createdBy ?? null,
        settings: payload.settings as unknown as Prisma.JsonObject,
      },
    })
    return {
      id: record.id,
      sourceGuildId: record.sourceGuildId,
      targetLabel: record.targetLabel,
      tier: record.tier,
      createdBy: record.createdBy,
      createdAt: record.createdAt.toISOString(),
      settings: (record.settings as ServerFeatureSettings) ?? defaultServerFeatureSettings,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to create incident mirror:", error)
    return null
  }
}

export const getLatestIncidentMirror = async (sourceGuildId: string, targetLabel = "staging") => {
  try {
    const db = getPool()
    if (!db) return null
    const record = await db.incidentMirror.findFirst({
      where: { sourceGuildId, targetLabel },
      orderBy: { createdAt: "desc" },
    })
    if (!record) return null
    return {
      id: record.id,
      sourceGuildId: record.sourceGuildId,
      targetLabel: record.targetLabel,
      tier: record.tier,
      createdBy: record.createdBy,
      createdAt: record.createdAt.toISOString(),
      settings: (record.settings as ServerFeatureSettings) ?? defaultServerFeatureSettings,
    } satisfies IncidentMirrorRecord
  } catch (error) {
    logDbError("[VectoBeat] Failed to load incident mirror:", error)
    return null
  }
}
