import { ACTIVE_SUBSCRIPTION_STATUSES } from "./db"
import { getPrismaClient } from "./prisma"
import { setting } from "./settings"

type Priced = { metadata?: Record<string, string | undefined> | null; items?: { data?: Array<{ price?: { id?: string | null; nickname?: string | null } | null }> } }

/**
 * The plan of a subscription is what is being paid for. Whoever changes it in the customer portal of Stripe
 * gets another price, while the notes of the first order (metadata) stay as they were.
 */
export const tierOfSubscription = (subscription: Priced, read: (_key: string) => string | undefined = setting): string => {
  const price = subscription.items?.data?.[0]?.price
  if (price?.id) {
    for (const tier of ["starter", "pro"]) {
      for (const cycle of ["MONTHLY", "YEARLY"]) if (read(`STRIPE_PRICE_${tier.toUpperCase()}_${cycle}`)?.trim() === price.id) return tier
    }
  }
  return subscription.metadata?.tierId || subscription.metadata?.tier || price?.nickname || price?.id || "starter"
}

/** A plan that is being paid at Stripe for this server. A second one would be charged on top of it. */
export const paidPlanOf = async (guildId: string, db = getPrismaClient()): Promise<{ id: string; discordId: string; tier: string } | null> =>
  (await db?.subscription.findFirst({
    where: { guildId, id: { startsWith: "sub_" }, status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES, "past_due", "unpaid"] } },
    select: { id: true, discordId: true, tier: true },
  })) ?? null
