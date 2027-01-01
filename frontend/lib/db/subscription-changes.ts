/** Memberships: create, or take over what Stripe says. */
import { logError as logDbError } from "../utils/error-handling"
import { normalizeTierId } from "../memberships"
import { tellUplytech } from "../uplytech/events"
import { getPool } from "./shared"
import { getServerSettings, updateServerSettings } from "./server-settings"
import { provisionDefaultsForTier } from "./plans"
import { mapSubscription } from "./subscriptions"

interface UpsertSubscriptionPayload {
  id: string
  discordId: string
  guildId: string
  guildName?: string | null
  stripeCustomerId?: string | null
  tier: string
  status: string
  monthlyPrice: number
  currentPeriodStart: Date
  currentPeriodEnd: Date
  /** Only an explicit admin action may move an existing subscription to another account. */
  allowOwnerChange?: boolean
}

/**
 * A stored subscription keeps its account. Writing it under a different
 * discordId is refused unless the caller asks for it explicitly.
 */
export const subscriptionOwnerChangeRefused = (
  existingOwner: string | null | undefined,
  payload: Pick<UpsertSubscriptionPayload, "discordId" | "allowOwnerChange">,
) => Boolean(existingOwner) && existingOwner !== payload.discordId && !payload.allowOwnerChange

export const planChanged = (row: { guildId: string; tier: string; status: string; currentPeriodEnd: Date }) =>
  tellUplytech("plan.changed", { guild_id: row.guildId, tier: row.tier, status: row.status, until: row.currentPeriodEnd?.toISOString() ?? null })

export const upsertSubscription = async (payload: UpsertSubscriptionPayload) => {
  try {
    const db = getPool()
    if (!db) {
      return null
    }

    const existing = await db.subscription.findUnique({ where: { id: payload.id }, select: { discordId: true, tier: true, status: true } })
    if (subscriptionOwnerChangeRefused(existing?.discordId, payload)) {
      console.warn("[VectoBeat] Refused to move subscription to another account:", JSON.stringify(payload.id))
      return null
    }

    const normalizedTier = normalizeTierId(payload.tier)

    const record = await db.subscription.upsert({
      where: { id: payload.id },
      update: {
        discordId: payload.discordId,
        guildId: payload.guildId,
        guildName: payload.guildName || null,
        stripeCustomerId: payload.stripeCustomerId ?? null,
        tier: normalizedTier,
        status: payload.status,
        monthlyPrice: payload.monthlyPrice,
        currentPeriodStart: payload.currentPeriodStart,
        currentPeriodEnd: payload.currentPeriodEnd,
      },
      create: {
        id: payload.id,
        discordId: payload.discordId,
        guildId: payload.guildId,
        guildName: payload.guildName || null,
        stripeCustomerId: payload.stripeCustomerId ?? null,
        tier: normalizedTier,
        status: payload.status,
        monthlyPrice: payload.monthlyPrice,
        currentPeriodStart: payload.currentPeriodStart,
        currentPeriodEnd: payload.currentPeriodEnd,
      },
    })

    if (payload.status === "active") {
      await db.subscription.updateMany({
        where: {
          guildId: payload.guildId,
          id: { not: payload.id },
          status: "active",
        },
        data: { status: "canceled" },
      })
    }

    if (payload.status === "active") {
      const settings = await getServerSettings(payload.guildId)
      const provisioned = provisionDefaultsForTier(settings, normalizedTier)
      await updateServerSettings(payload.guildId, payload.discordId, provisioned)
    }
    // Stripe reports the same plan again and again. UplyTech only hears about changes.
    if (existing?.tier !== record.tier || existing?.status !== record.status) await planChanged(record)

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
    logDbError("[VectoBeat] Failed to upsert subscription:", error)
    return null
  }
}
