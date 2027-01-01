/** Memberships: change single values and delete. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { isInstanceOf } from "../prisma"
import { normalizeTierId } from "../memberships"
import { getPool } from "./shared"
import { getSubscriptionById, mapSubscription } from "./subscriptions"
import { planChanged } from "./subscription-changes"

interface UpdateSubscriptionPayload {
  tier?: string
  status?: string
  monthlyPrice?: number
  guildName?: string | null
  guildId?: string
  currentPeriodStart?: Date
  currentPeriodEnd?: Date
}

export const updateSubscriptionById = async (id: string, updates: UpdateSubscriptionPayload) => {
  try {
    const db = getPool()
    if (!db) {
      return null
    }

    const data: Prisma.SubscriptionUpdateInput = {}

    if (typeof updates.tier === "string") {
      data.tier = normalizeTierId(updates.tier)
    }
    if (typeof updates.status === "string") {
      data.status = updates.status
    }
    if (typeof updates.monthlyPrice === "number" && Number.isFinite(updates.monthlyPrice)) {
      data.monthlyPrice = updates.monthlyPrice
    }
    if (typeof updates.guildName === "string" || updates.guildName === null) {
      data.guildName = updates.guildName ?? null
    }
    if (typeof updates.guildId === "string") {
      data.guildId = updates.guildId
    }
    if (updates.currentPeriodStart instanceof Date) {
      data.currentPeriodStart = updates.currentPeriodStart
    }
    if (updates.currentPeriodEnd instanceof Date) {
      data.currentPeriodEnd = updates.currentPeriodEnd
    }

    if (Object.keys(data).length === 0) {
      return getSubscriptionById(id)
    }

    const record = await db.subscription.update({
      where: { id },
      data,
    })
    if (data.tier !== undefined || data.status !== undefined) await planChanged(record)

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
    if (isInstanceOf(error, Prisma.PrismaClientKnownRequestError) && (error as any).code === "P2025") {
      return null
    }

    logDbError("[VectoBeat] Failed to update subscription:", error)
    return null
  }
}

export const deleteSubscriptionById = async (id: string) => {
  try {
    const db = getPool()
    if (!db) return false

    const record = await db.subscription.delete({
      where: { id },
    })
    await planChanged({ ...record, status: "deleted" })
    return true
  } catch (error) {
    if (isInstanceOf(error, Prisma.PrismaClientKnownRequestError) && (error as any).code === "P2025") {
      return false
    }
    logDbError("[VectoBeat] Failed to delete subscription:", error)
    return false
  }
}
