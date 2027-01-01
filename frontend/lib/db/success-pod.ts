/** Requests to the success team. */
import { logError as logDbError } from "../utils/error-handling"
import { mapSuccessPodRequest, type SuccessPodRequestRecord } from "./success-pod-rows"
import { getPool } from "./shared"

type SuccessPodRequestInput = {
  guildId: string
  guildName?: string | null
  contact?: string | null
  summary: string
  tier?: string | null
  createdBy?: string | null
  source?: string | null
}

export const recordSuccessPodRequest = async (
  payload: SuccessPodRequestInput,
): Promise<SuccessPodRequestRecord | null> => {
  try {
    const db = getPool()
    if (!db) return null
    const entryNote = payload.source
      ? `Request submitted via ${payload.source}.`
      : "Request submitted by customer."
    const record = await db.successPodRequest.create({
      data: {
        guildId: payload.guildId,
        guildName: payload.guildName ?? null,
        tier: payload.tier ?? null,
        contact: payload.contact ?? null,
        summary: payload.summary,
        status: "submitted",
        createdBy: payload.createdBy ?? null,
        timelineEntries: {
          create: {
            kind: "submitted",
            note: entryNote,
            actor: payload.createdBy ?? null,
          },
        },
      },
      include: {
        timelineEntries: true,
      },
    })
    return mapSuccessPodRequest(record)
  } catch (error) {
    logDbError("[VectoBeat] Failed to create success pod request:", error)
    return null
  }
}

export const getSuccessPodRequests = async (
  guildId: string,
  limit = 10,
): Promise<SuccessPodRequestRecord[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const safeLimit = Math.max(1, Math.min(25, limit))
    const records = await db.successPodRequest.findMany({
      where: { guildId },
      orderBy: { submittedAt: "desc" },
      take: safeLimit,
      include: { timelineEntries: true },
    })
    return records.map(mapSuccessPodRequest)
  } catch (error) {
    logDbError("[VectoBeat] Failed to load success pod requests:", error)
    return []
  }
}
