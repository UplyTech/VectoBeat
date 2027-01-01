/** Requests to the concierge. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

type ConciergeRequestInput = {
  guildId: string
  tier?: string | null
  contact?: string | null
  summary: string
  hours?: number
  slaMinutes?: number | null
  createdAt?: Date
  resolvedBy?: string | null
  resolvedById?: string | null
  resolutionNote?: string | null
}

export const recordConciergeRequest = async (payload: ConciergeRequestInput) => {
  try {
    const db = getPool()
    if (!db) return null
    const record = await db.conciergeRequest.create({
      data: {
        guildId: payload.guildId,
        tier: payload.tier ?? null,
        contact: payload.contact ?? null,
        summary: payload.summary,
        hours: Math.max(1, Math.min(8, Number(payload.hours ?? 1))),
        slaMinutes: payload.slaMinutes ?? null,
        createdAt: payload.createdAt ?? new Date(),
        resolvedBy: payload.resolvedBy ?? null,
        resolvedById: payload.resolvedById ?? null,
        resolutionNote: payload.resolutionNote ?? null,
      },
    })
    return record
  } catch (error) {
    logDbError("[VectoBeat] Failed to create concierge request:", error)
    return null
  }
}

export const resolveConciergeRequest = async (payload: {
  requestId: string
  guildId: string
  actor?: string | null
  actorId?: string | null
  note?: string | null
}) => {
  try {
    const db = getPool()
    if (!db) return false
    const now = new Date()
    const result = await db.conciergeRequest.updateMany({
      where: { id: payload.requestId, guildId: payload.guildId },
      data: {
        status: "resolved",
        respondedAt: now,
        resolvedAt: now,
        resolvedBy: payload.actor ?? null,
        resolvedById: payload.actorId ?? null,
        resolutionNote: payload.note ?? null,
      },
    })
    return result.count > 0
  } catch (error) {
    logDbError("[VectoBeat] Failed to resolve concierge request:", error)
    return false
  }
}

export const getConciergeUsage = async (
  guildId: string,
  windowDays = 30,
  totalHoursOverride: number | null = 2,
): Promise<{ remaining: number | null; total: number | null; used: number }> => {
  try {
    const db = getPool()
    if (!db) {
      return { remaining: 0, total: 0, used: 0 }
    }
    const since = new Date(Date.now() - Math.abs(windowDays) * 24 * 60 * 60 * 1000)
    const totalHours = typeof totalHoursOverride === "number" ? Math.max(0, totalHoursOverride) : null
    const entries = await db.conciergeRequest.findMany({
      where: { guildId, createdAt: { gte: since } },
      select: { hours: true },
    })
    const used = entries.reduce((sum, entry) => sum + (entry.hours ?? 0), 0)
    const remaining = totalHours === null ? null : Math.max(0, totalHours - used)
    return { remaining, total: totalHours, used }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load concierge usage:", error)
    return { remaining: 0, total: 0, used: 0 }
  }
}
