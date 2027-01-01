/** The queue of a server, as the bot reported it last. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import type { MembershipTier } from "../memberships"
import type { QueueSnapshot } from "@/types/queue-sync"
import { asJsonObject } from "./json"
import { getPool } from "./shared"

type QueueSnapshotRecord = {
  guildId: string
  tier: string | null
  payload: Prisma.JsonValue
  expiresAt: Date | null
  updatedAt: Date
}

const asQueueSnapshot = (record: QueueSnapshotRecord | null): { snapshot: QueueSnapshot; expiresAt: Date | null } | null => {
  if (!record) return null
  const snapshot = asJsonObject<QueueSnapshot>(record.payload)
  if (!snapshot) return null
  return { snapshot, expiresAt: record.expiresAt }
}

export const saveQueueSnapshot = async (snapshot: QueueSnapshot, tier: MembershipTier, expiresAt: Date | null) => {
  try {
    const db = getPool()
    if (!db) return null
    const incomingUpdatedAt = snapshot.updatedAt ? new Date(snapshot.updatedAt) : new Date()
    const existing = await db.queueSnapshot.findUnique({ where: { guildId: snapshot.guildId } })
    if (existing && existing.updatedAt && existing.updatedAt > incomingUpdatedAt) {
      return asQueueSnapshot(existing as unknown as QueueSnapshotRecord)
    }
    const record = await db.queueSnapshot.upsert({
      where: { guildId: snapshot.guildId },
      update: {
        tier,
        payload: snapshot as unknown as Prisma.InputJsonValue,
        expiresAt,
        updatedAt: incomingUpdatedAt,
      },
      create: {
        guildId: snapshot.guildId,
        tier,
        payload: snapshot as unknown as Prisma.InputJsonValue,
        expiresAt,
        updatedAt: incomingUpdatedAt,
      },
    })
    return asQueueSnapshot(record as unknown as QueueSnapshotRecord)
  } catch (error) {
    logDbError("[VectoBeat] Failed to persist queue snapshot:", error)
    return null
  }
}

export const loadQueueSnapshot = async (guildId: string) => {
  try {
    const db = getPool()
    if (!db) return null
    const record = await db.queueSnapshot.findUnique({
      where: { guildId },
    })
    return asQueueSnapshot(record as unknown as QueueSnapshotRecord)
  } catch (error) {
    logDbError("[VectoBeat] Failed to load queue snapshot:", error)
    return null
  }
}

export const purgeExpiredQueueSnapshots = async (now = new Date()) => {
  try {
    const db = getPool()
    if (!db) return 0
    const result = await db.queueSnapshot.deleteMany({
      where: { expiresAt: { lt: now } },
    })
    return result.count
  } catch (error) {
    logDbError("[VectoBeat] Failed to purge queue snapshots:", error)
    return 0
  }
}
