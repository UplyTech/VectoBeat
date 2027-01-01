/** The contact of a large customer. */
import { Prisma, type ScaleAccountContact } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

type ScaleAccountContactRecord = {
  id: string
  guildId: string
  managerName: string | null
  managerEmail: string | null
  managerDiscord: string | null
  escalationChannel: string | null
  escalationNotes: string | null
  updatedAt: string
  createdAt: string
}

const mapScaleContact = (row: ScaleAccountContact): ScaleAccountContactRecord => ({
  id: row.id,
  guildId: row.guildId,
  managerName: row.managerName,
  managerEmail: row.managerEmail,
  managerDiscord: row.managerDiscord,
  escalationChannel: row.escalationChannel,
  escalationNotes: row.escalationNotes,
  updatedAt: row.updatedAt.toISOString(),
  createdAt: row.createdAt.toISOString(),
})

export const getScaleAccountContact = async (guildId: string): Promise<ScaleAccountContactRecord | null> => {
  try {
    const db = getPool()
    if (!db) return null
    const record = await db.scaleAccountContact.findUnique({ where: { guildId } })
    return record ? mapScaleContact(record) : null
  } catch (error) {
    logDbError("[VectoBeat] Failed to load account contact:", error)
    return null
  }
}

type ScaleAccountContactInput = {
  managerName?: string | null
  managerEmail?: string | null
  managerDiscord?: string | null
  escalationChannel?: string | null
  escalationNotes?: string | null
}

export const upsertScaleAccountContact = async (
  guildId: string,
  input: ScaleAccountContactInput,
): Promise<ScaleAccountContactRecord | null> => {
  try {
    const db = getPool()
    if (!db) return null
    const payload: Prisma.ScaleAccountContactUncheckedCreateInput = {
      guildId,
      managerName: input.managerName ?? null,
      managerEmail: input.managerEmail ?? null,
      managerDiscord: input.managerDiscord ?? null,
      escalationChannel: input.escalationChannel ?? null,
      escalationNotes: input.escalationNotes ?? null,
    }
    const record = await db.scaleAccountContact.upsert({
      where: { guildId },
      create: payload,
      update: {
        managerName: payload.managerName,
        managerEmail: payload.managerEmail,
        managerDiscord: payload.managerDiscord,
        escalationChannel: payload.escalationChannel,
        escalationNotes: payload.escalationNotes,
      },
    })
    return mapScaleContact(record)
  } catch (error) {
    logDbError("[VectoBeat] Failed to upsert account contact:", error)
    return null
  }
}
