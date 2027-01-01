/** How a person can be reached. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

interface UserContactRecord {
  discordId: string
  email: string | null
  phone: string | null
  stripeCustomerId: string | null
}

const mapContact = (row: UserContactRecord | null) => {
  if (!row) {
    return { email: null, phone: null, stripeCustomerId: null }
  }
  return {
    email: row.email,
    phone: row.phone,
    stripeCustomerId: row.stripeCustomerId,
  }
}

export const getUserContact = async (discordId: string) => {
  try {
    const db = getPool()
    if (!db) {
      return { email: null, phone: null, stripeCustomerId: null }
    }

    const record = await db.userContact.findUnique({
      where: { discordId },
      select: { discordId: true, email: true, phone: true, stripeCustomerId: true },
    })

    return mapContact(record as UserContactRecord | null)
  } catch (error) {
    logDbError("[VectoBeat] Failed to load user contact:", error)
    return { email: null, phone: null, stripeCustomerId: null }
  }
}

export const upsertUserContact = async (payload: {
  discordId: string
  email?: string | null
  phone?: string | null
  stripeCustomerId?: string | null
}) => {
  try {
    const db = getPool()
    if (!db) {
      return
    }

    await db.userContact.upsert({
      where: { discordId: payload.discordId },
      update: {
        email: payload.email ?? undefined,
        phone: payload.phone ?? undefined,
        stripeCustomerId: payload.stripeCustomerId ?? undefined,
      },
      create: {
        discordId: payload.discordId,
        email: payload.email ?? null,
        phone: payload.phone ?? null,
        stripeCustomerId: payload.stripeCustomerId ?? null,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to upsert user contact:", error)
  }
}

export const findDiscordIdByStripeCustomerId = async (customerId: string | null | undefined) => {
  if (!customerId) return null
  try {
    const db = getPool()
    if (!db) return null
    const record = await db.userContact.findFirst({
      where: { stripeCustomerId: customerId },
      select: { discordId: true },
    })
    return record?.discordId ?? null
  } catch (error) {
    logDbError("[VectoBeat] Failed to resolve discordId by stripe customer:", error)
    return null
  }
}
