/** The steps of a request to the success team. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { mapSuccessPodRequest, type SuccessPodRequestRecord } from "./success-pod-rows"
import { getPool } from "./shared"

type SuccessPodActionInput = {
  requestId: string
  guildId?: string
  action: "acknowledged" | "scheduled" | "resolved"
  actor?: string | null
  actorId?: string | null
  note?: string | null
  assignedTo?: string | null
  assignedContact?: string | null
  scheduledFor?: Date | null
  resolutionNote?: string | null
}

export const progressSuccessPodRequest = async (
  payload: SuccessPodActionInput,
): Promise<SuccessPodRequestRecord | null> => {
  try {
    const db = getPool()
    if (!db) return null
    const existing = await db.successPodRequest.findUnique({
      where: { id: payload.requestId },
      include: { timelineEntries: true },
    })
    if (!existing) {
      return null
    }
    if (payload.guildId && existing.guildId !== payload.guildId) {
      return null
    }
    const now = new Date()
    const data: Prisma.SuccessPodRequestUpdateInput = {}
    const kind: string = payload.action
    let note = payload.note ?? ""
    switch (payload.action) {
      case "acknowledged": {
        data.status = "acknowledged"
        data.acknowledgedAt = existing.acknowledgedAt ?? now
        if (payload.assignedTo !== undefined) {
          data.assignedTo = payload.assignedTo
        }
        if (payload.assignedContact !== undefined) {
          data.assignedContact = payload.assignedContact
        }
        if (!note) {
          note = "Request acknowledged by success pod."
        }
        break
      }
      case "scheduled": {
        data.status = "scheduled"
        data.scheduledAt = now
        data.scheduledFor = payload.scheduledFor ?? now
        data.acknowledgedAt = existing.acknowledgedAt ?? now
        if (payload.assignedTo !== undefined) {
          data.assignedTo = payload.assignedTo
        }
        if (payload.assignedContact !== undefined) {
          data.assignedContact = payload.assignedContact
        }
        if (!note) {
          note = "Session scheduled with success pod."
        }
        break
      }
      case "resolved": {
        data.status = "resolved"
        data.resolvedAt = now
        data.acknowledgedAt = existing.acknowledgedAt ?? now
        data.resolutionNote = payload.resolutionNote ?? payload.note ?? existing.resolutionNote ?? null
        if (!note) {
          note = "Request resolved."
        }
        break
      }
      default:
        return null
    }

    const updated = await db.successPodRequest.update({
      where: { id: existing.id },
      data: {
        ...data,
        timelineEntries: {
          create: {
            kind,
            note,
            actor: payload.actor ?? null,
            actorId: payload.actorId ?? null,
          },
        },
      },
      include: { timelineEntries: true },
    })
    return mapSuccessPodRequest(updated)
  } catch (error) {
    logDbError("[VectoBeat] Failed to progress success pod request:", error)
    return null
  }
}
