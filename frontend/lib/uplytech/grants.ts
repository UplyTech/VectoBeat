import { notifySettingsChange } from "../bot-status"
import { updateSubscriptionById, upsertSubscription } from "../db"
import { isMembershipTier } from "../memberships"
import { getPrismaClient } from "../prisma"
import { audited, type TeamActor } from "../team/audit"
import { cleanText, TeamError } from "../team/errors"
import { teamDb, type Db } from "../team/tickets"
import { atStripe, endAtStripe, tellBuyer, type EndStripe, type When } from "./end-bought"
import { GRANT_PREFIX, grantId, isGrant, NO_END } from "./grant-id"
import { isGuildId } from "./plans"

/**
 * Plans that UplyTech gives to a server through /api/central/v1. They are written into
 * VectoBeat's own table, cost nothing and end on their day, or never with `until: null`.
 * A plan that somebody has bought is not replaced by a given one. UplyTech can end it,
 * though: at Stripe first, then here (end-bought.ts).
 */
const LONGEST_MS = 5 * 366 * 86_400_000
/** An order that was never paid is no plan. */
export const OWN_PLAN_STATUSES = ["active", "trialing", "pending", "past_due", "unpaid", "paused"]

type Deps = { db?: Db; save?: typeof upsertSubscription; change?: typeof updateSubscriptionById; tellBot?: (_guildId: string) => Promise<unknown>; now?: Date; stripe?: EndStripe; tell?: typeof tellBuyer }
const runningPlans = (guildId: string, db: Db): Promise<Db[]> => db.subscription.findMany({ where: { guildId, status: { in: OWN_PLAN_STATUSES } } })

export const givePlan = async (input: { actor: TeamActor; guildId: string; tier: unknown; until: unknown; accountId: unknown; guildName?: unknown }, deps: Deps = {}) => {
  const { db = teamDb(), save = upsertSubscription, tellBot = notifySettingsChange, now = new Date() } = deps
  const { guildId, accountId } = input
  const tier = typeof input.tier === "string" ? input.tier.trim().toLowerCase() : ""
  if (!isMembershipTier(tier) || tier === "free") throw new TeamError(400, "unknown_tier")
  const endless = input.until === null
  const until = endless ? NO_END : typeof input.until === "string" && /^\d{4}-\d{2}-\d{2}T/.test(input.until) ? new Date(input.until) : null
  if (!until || !(until > now) || (!endless && until.getTime() - now.getTime() > LONGEST_MS)) throw new TeamError(400, "invalid_until")
  if (!isGuildId(accountId)) throw new TeamError(400, "account_needed")
  if (!(await db.userProfile.findUnique({ where: { discordId: accountId }, select: { discordId: true } }))) throw new TeamError(404, "account_not_found")
  const running = await runningPlans(guildId, db)
  if (running.some((row) => !isGrant(row.id))) throw new TeamError(409, "own_plan")
  const before = running.find((row) => isGrant(row.id))
  await audited({ actor: input.actor, area: "plans", action: "give_plan", target: guildId, details: { tier, until: endless ? "no end" : until.toISOString() } }, async () => {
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

export type Ended = { id: string; endsAt: string; paidUntil: string | null }

/**
 * Takes back a given plan at once. Without one, the bought plan of the server ends: at the end of
 * the paid time, or right away with `when: "now"`. `paidUntil` then says what is left to refund.
 */
export const withdrawPlan = async (input: { actor: TeamActor; guildId: string; when?: unknown; reason?: unknown }, deps: Deps = {}): Promise<Ended[]> => {
  const { db = teamDb(), change = updateSubscriptionById, tellBot = notifySettingsChange, now = new Date(), tell = tellBuyer } = deps
  const given = input.when ?? "period_end"
  if (given !== "period_end" && given !== "now") throw new TeamError(400, "invalid_when")
  const when: When = given
  const reason = cleanText(input.reason, 500)
  const running = await runningPlans(input.guildId, db)
  if (!running.length) throw new TeamError(404, "no_plan")
  const grant = running.find((row) => isGrant(row.id))
  const rows = grant ? [grant] : running
  const ended = await audited({ actor: input.actor, area: "plans", action: grant ? "withdraw_plan" : "end_bought_plan", target: input.guildId, ...(grant ? {} : { details: { when, ...(reason && { reason }) } }) }, async () => {
    const done: Array<{ row: Db; endsAt: Date; paidUntil: Date | null }> = []
    for (const row of rows) {
      const bought = atStripe(row.id)
      const paidUntil = bought ? await endAtStripe(row.id, when, deps.stripe ?? ((await import("../stripe")).stripe as unknown as EndStripe)) : null
      const later = bought && when === "period_end" && paidUntil && paidUntil > now
      // Until the paid day the plan stays as it is. Stripe reports the end, and the webhook closes the row.
      if (!later && !(await change(row.id, { status: "canceled", currentPeriodEnd: now }))) throw new TeamError(503, "no_database")
      done.push({ row, endsAt: later ? paidUntil : now, paidUntil })
    }
    return done
  }, db as never)
  await tellBot(input.guildId).catch(() => undefined)
  for (const { row, endsAt } of ended) if (atStripe(row.id)) await tell({ row, endsAt, when, reason }, db)
  return ended.map(({ row, endsAt, paidUntil }) => ({ id: row.id as string, endsAt: endsAt.toISOString(), paidUntil: paidUntil?.toISOString() ?? null }))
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
