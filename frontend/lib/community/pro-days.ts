import { paymentsEnabled } from "../payments"
import { community, CommunityError, type Db } from "./core"
import { DAY_CHOICES, POINTS_PER_DAY } from "./point-rules"
import { account } from "./points"
import { settingsEnv } from "../settings"

const DAY_MS = 86_400_000

/**
 * Points can be exchanged once plans are sold, or earlier as trial days if COMMUNITY_TRIAL_DAYS is on.
 * Both give the same Pro days in the table `pro_days`. No contract comes with them and nothing renews.
 */
export const redeeming = (env: Record<string, string | undefined> = settingsEnv()): "plan" | "trial" | null =>
  paymentsEnabled(env) ? "plan" : ["1", "true"].includes(env.COMMUNITY_TRIAL_DAYS?.trim().toLowerCase() ?? "") ? "trial" : null

export const proDaysUntil = async (guildId: string, db: Db = community(), now = new Date()): Promise<Date | null> =>
  (await db.proDay.findMany({ where: { guildId, startsAt: { lte: now }, endsAt: { gt: now } }, orderBy: { endsAt: "desc" }, take: 1 }))[0]?.endsAt ?? null

export const redeem = async (discordId: string, guild: { id: string; name: string }, days: unknown, db: Db = community(), env: Record<string, string | undefined> = settingsEnv(), now = new Date()) => {
  if (!redeeming(env)) throw new CommunityError("not_yet", 409)
  if (!DAY_CHOICES.includes(days as (typeof DAY_CHOICES)[number])) throw new CommunityError("invalid_days")
  const cost = Number(days) * POINTS_PER_DAY
  // Serializable: two clicks at the same time must not spend the same points twice.
  return db.$transaction(async (tx: Db) => {
    if ((await account(discordId, tx)).balance < cost) throw new CommunityError("not_enough_points", 409)
    const last = await tx.proDay.findMany({ where: { guildId: guild.id, endsAt: { gt: now } }, orderBy: { endsAt: "desc" }, take: 1 })
    const startsAt: Date = last[0]?.endsAt ?? now
    const endsAt = new Date(startsAt.getTime() + Number(days) * DAY_MS)
    const row = await tx.proDay.create({ data: { guildId: guild.id, guildName: guild.name.slice(0, 120), discordId, source: "points", days: Number(days), startsAt, endsAt } })
    await tx.pointBooking.create({ data: { discordId, amount: -cost, reason: "redeemed", ref: row.id } })
    return { until: endsAt.toISOString() }
  }, { isolationLevel: "Serializable" })
}
