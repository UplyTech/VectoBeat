/** Memberships: read and list. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { normalizeTierId } from "../memberships"
import { getPool } from "./shared"

type SubscriptionRecord = {
  id: string
  discordId: string
  guildId: string
  guildName: string | null
  stripeCustomerId: string | null
  tier: string
  status: string
  monthlyPrice: Prisma.Decimal | number
  currentPeriodStart: Date
  currentPeriodEnd: Date
}

export const mapSubscription = (row: SubscriptionRecord) => ({
  id: row.id,
  discordId: row.discordId,
  discordServerId: row.guildId,
  name: row.guildName || "Unknown Server",
  tier: normalizeTierId(row.tier),
  status: row.status,
  stripeCustomerId: row.stripeCustomerId,
  pricePerMonth: Number(row.monthlyPrice),
  currentPeriodStart: row.currentPeriodStart.toISOString(),
  currentPeriodEnd: row.currentPeriodEnd.toISOString(),
})

export type SubscriptionSummary = ReturnType<typeof mapSubscription>

export const getUserSubscriptions = async (discordId: string) => {
  try {
    const db = getPool()
    if (!db) {
      return []
    }

    const subscriptions = await db.subscription.findMany({
      where: { discordId },
      orderBy: { createdAt: "desc" },
    })

    const seenActive = new Set<string>()
    const filtered = subscriptions.filter((row) => {
      if (row.status !== "active") return true
      if (seenActive.has(row.guildId)) {
        return false
      }
      seenActive.add(row.guildId)
      return true
    })

    return filtered.map((row) =>
      mapSubscription({
        id: row.id,
        discordId: row.discordId,
        guildId: row.guildId,
        guildName: row.guildName,
        stripeCustomerId: row.stripeCustomerId,
        tier: row.tier,
        status: row.status,
        monthlyPrice: row.monthlyPrice,
        currentPeriodStart: row.currentPeriodStart,
        currentPeriodEnd: row.currentPeriodEnd,
      }),
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to load subscriptions:", error)
    return []
  }
}

export const listAllSubscriptions = async () => {
  try {
    const db = getPool()
    if (!db) return []

    const records = await db.subscription.findMany({
      orderBy: { createdAt: "desc" },
    })

    return records.map((row) =>
      mapSubscription({
        id: row.id,
        discordId: row.discordId,
        guildId: row.guildId,
        guildName: row.guildName,
        stripeCustomerId: row.stripeCustomerId,
        tier: row.tier,
        status: row.status,
        monthlyPrice: row.monthlyPrice,
        currentPeriodStart: row.currentPeriodStart,
        currentPeriodEnd: row.currentPeriodEnd,
      }),
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to list subscriptions:", error)
    return []
  }
}

export const getSubscriptionById = async (id: string) => {
  try {
    const db = getPool()
    if (!db) {
      return null
    }

    const record = await db.subscription.findUnique({
      where: { id },
    })

    if (!record) {
      return null
    }

    return mapSubscription({
      id: record.id,
      discordId: record.discordId,
      guildId: record.guildId,
      guildName: record.guildName,
      stripeCustomerId: record.stripeCustomerId,
      tier: record.tier,
      status: record.status,
      monthlyPrice: record.monthlyPrice,
      currentPeriodStart: record.currentPeriodStart,
      currentPeriodEnd: record.currentPeriodEnd,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to load subscription:", error)
    return null
  }
}
