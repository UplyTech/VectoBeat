/** The plan of a server. */
import { proDaysUntil } from "../community/pro-days"
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { normalizeTierId, type MembershipTier } from "../memberships"
import { uplytech } from "../uplytech/config"
import { centralPlans } from "../uplytech/plans"
import { getPool } from "./shared"
import { runningPlan } from "./plans"

/** What UplyTech has given to a server. Only asked where VectoBeat has nothing of its own, not even an unpaid plan. */
const centralTierOf = async (guildId: string, db: { subscription: { count: (_query: Prisma.SubscriptionCountArgs) => Promise<number> } }): Promise<MembershipTier> => {
  if (!uplytech()?.plans) return "free"
  return (await db.subscription.count({ where: { guildId, status: { in: ["past_due", "unpaid", "paused"] } } })) ? "free" : centralPlans.tier(guildId)
}

export const getGuildSubscriptionTier = async (guildId: string): Promise<MembershipTier> => {
  try {
    const db = getPool()
    if (!db) return "free"

    const record = await db.subscription.findFirst({
      where: {
        guildId,
        ...runningPlan(),
      },
      orderBy: { updatedAt: "desc" },
    })

    const tier = normalizeTierId(record?.tier)
    // Days from the points account (lib/community/pro-days.ts) lift Free and Starter to Pro for a while.
    if (tier !== "free" && tier !== "starter") return tier
    if (await proDaysUntil(guildId, db)) return "pro"
    return record ? tier : await centralTierOf(guildId, db)
  } catch (error) {
    logDbError("[VectoBeat] Failed to resolve guild membership tier:", error)
    return "free"
  }
}

/** The plans of several servers at once, without those on Free. */
export const getServerTiers = async (guildIds: string[]): Promise<Record<string, MembershipTier>> => {
  const db = getPool()
  if (!db || !guildIds.length) return {}
  try {
    // With UplyTech any server can have a plan. Otherwise only those that stand in one of the two tables.
    const wanted = uplytech()?.plans
      ? guildIds
      : [...new Set((await Promise.all([
          db.subscription.findMany({ where: { guildId: { in: guildIds }, ...runningPlan() }, select: { guildId: true } }),
          db.proDay.findMany({ where: { guildId: { in: guildIds }, endsAt: { gt: new Date() } }, select: { guildId: true } }),
        ])).flat().map((row) => row.guildId))]
    const tiers = await Promise.all(wanted.map(async (id) => [id, await getGuildSubscriptionTier(id)] as const))
    return Object.fromEntries(tiers.filter(([, tier]) => tier !== "free"))
  } catch (error) {
    logDbError("[VectoBeat] Failed to load the plans of several servers:", error)
    return {}
  }
}
