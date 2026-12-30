import { notifySettingsChange } from "../bot-status"
import { updateSubscriptionById, upsertSubscription } from "../db"
import { isMembershipTier } from "../memberships"
import { getPrismaClient } from "../prisma"
import { audited, type TeamActor } from "../team/audit"
import { cleanText, TeamError } from "../team/errors"
import { teamDb, type Db } from "../team/tickets"
import { GRANT_PREFIX, grantId, isGrant } from "./grant-id"
import { isGuildId } from "./plans"

/**
 * Plans that UplyTech gives to a server through /api/central/v1. They are written into
 * VectoBeat's own table, cost nothing and always have an end. A plan that somebody has
 * bought or that the team has set stays untouched: there VectoBeat decides.
 */
const LONGEST_MS = 5 * 366 * 86_400_000
/** An order that was never paid is no plan. */
export const OWN_PLAN_STATUSES = ["active", "trialing", "pending", "past_due", "unpaid", "paused"]

type Deps = { db?: Db; save?: typeof upsertSubscription; change?: typeof updateSubscriptionById; tellBot?: (_guildId: string) => Promise<unknown>; now?: Date }
const runningPlans = (guildId: string, db: Db): Promise<Db[]> => db.subscription.findMany({ where: { guildId, status: { in: OWN_PLAN_STATUSES } } })

export const givePlan = async (input: { actor: TeamActor; guildId: string; tier: unknown; until: unknown; accountId: unknown; guildName?: unknown }, deps: Deps = {}) => {
  const { db = teamDb(), save = upsertSubscription, tellBot = notifySettingsChange, now = new Date() } = deps
  const { guildId, accountId } = input
  const tier = typeof input.tier === "string" ? input.tier.trim().toLowerCase() : ""
  if (!isMembershipTier(tier) || tier === "free") throw new TeamError(400, "unknown_tier")
  const until = typeof input.until === "string" && /^\d{4}-\d{2}-\d{2}T/.test(input.until) ? new Date(input.until) : null
  if (!until || !(until > now) || until.getTime() - now.getTime() > LONGEST_MS) throw new TeamError(400, "invalid_until")
  if (!isGuildId(accountId)) throw new TeamError(400, "account_needed")
  if (!(await db.userProfile.findUnique({ where: { discordId: accountId }, select: { discordId: true } }))) throw new TeamError(404, "account_not_found")
  const running = await runningPlans(guildId, db)
  if (running.some((row) => !isGrant(row.id))) throw new TeamError(409, "own_plan")
  const before = running.find((row) => isGrant(row.id))
  await audited({ actor: input.actor, area: "plans", action: "give_plan", target: guildId, details: { tier, until: until.toISOString() } }, async () => {
    const saved = await save({
      id: grantId(guildId),
      discordId: accountId,
      guildId,
      guildName: cleanText(input.guildName, 120) || before?.guildName || null,
      tier,
      status: "active",
      monthlyPrice: 0,
      currentPeriodStart: before ? new Date(before.currentPeriodStart) : now,
      currentPeriodEnd: until,
      allowOwnerChange: true,
    })
    if (!saved) throw new TeamError(503, "no_database")
  }, db as never)
  await tellBot(guildId).catch(() => undefined)
}

export const withdrawPlan = async (input: { actor: TeamActor; guildId: string }, deps: Deps = {}) => {
  const { db = teamDb(), change = updateSubscriptionById, tellBot = notifySettingsChange, now = new Date() } = deps
  const running = await runningPlans(input.guildId, db)
  const grant = running.find((row) => isGrant(row.id))
  if (!grant) throw running.length ? new TeamError(409, "own_plan") : new TeamError(404, "no_plan")
  await audited({ actor: input.actor, area: "plans", action: "withdraw_plan", target: input.guildId }, async () => {
    if (!(await change(grant.id, { status: "canceled", currentPeriodEnd: now }))) throw new TeamError(503, "no_database")
  }, db as never)
  await tellBot(input.guildId).catch(() => undefined)
}

/** Ends what is over. Runs every minute, also after the connection was switched off. */
export const endGrants = async (deps: Deps = {}): Promise<number> => {
  const { db = getPrismaClient() as Db | null, change = updateSubscriptionById, tellBot = notifySettingsChange, now = new Date() } = deps
  if (!db) return 0
  const over: Db[] = await db.subscription.findMany({ where: { id: { startsWith: GRANT_PREFIX }, status: "active", currentPeriodEnd: { lte: now } }, take: 100 })
  for (const row of over) {
    await change(row.id, { status: "canceled" })
    await tellBot(row.guildId).catch(() => undefined)
  }
  return over.length
}
