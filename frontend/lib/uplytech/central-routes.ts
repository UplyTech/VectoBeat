/** What the UplyTech API may ask, and where the answer comes from. */
import { emitServerSettingsUpdate } from "../server-settings-sync"
import { getGuildSubscriptionTier } from "../db"
import { notifySettingsChange, triggerRoutingRebalance } from "../bot-status"
import { MEMBERSHIP_TIERS } from "../memberships"
import { SERVER_FEATURE_GROUPS, type ServerFeatureSettings } from "../server-settings"
import { saveGuildSettings, settingsWith } from "../settings-save"
import { HIDDEN_SETTINGS } from "../support/access"
import { proDaysUntil } from "../community/pro-days"
import { audited, type TeamActor } from "../team/audit"
import { TeamError } from "../team/errors"
import { readNumbers } from "../team/numbers"
import { findPeople } from "../team/people"
import type { TeamArea } from "../team/roles"
import { answerTicket, changeTicket, listTickets, readTicket, type Db } from "../team/tickets"
import { PRODUCT } from "./config"
import { hasNoEnd, isGrant } from "./grant-id"
import { givePlan, OWN_PLAN_STATUSES, withdrawPlan } from "./grants"
import { centralPlans } from "./plans"
import { accountIn, listInvoices } from "./central/invoices"

/** Role of answers in a conversation. The person belongs to UplyTech, not to our list of roles. */
const ROLE = "support"

const PAGE = 50

type Context = { actor: TeamActor; params: Record<string, string>; query: URLSearchParams; body: Record<string, unknown>; db: Db }

export type Route = {
  method: "GET" | "PUT" | "PATCH" | "POST" | "DELETE"
  path: string
  scope: string
  /** Written down before anything is read. Changes are written down by the code that makes them. */
  looks?: { area: TeamArea; action: string }
  run: (_context: Context) => Promise<unknown>
}

const OPTIONS = SERVER_FEATURE_GROUPS.flatMap((group) => group.options.map((option) => option.key)).filter((key) => !HIDDEN_SETTINGS.has(key))
const shown = (settings: ServerFeatureSettings) => Object.fromEntries(OPTIONS.map((key) => [key, settings[key]]))

const readSettings = async ({ params }: Context) => {
  const { tier, settings } = await settingsWith(params.guildId)
  return { guildId: params.guildId, tier, settings: shown(settings) }
}

const writeSettings = async ({ actor, params: { guildId }, body, db }: Context) => {
  const given = body.settings
  if (!given || typeof given !== "object" || Array.isArray(given)) throw new TeamError(400, "nothing_to_change")
  const keys = Object.keys(given)
  if (!keys.length) throw new TeamError(400, "nothing_to_change")
  const unknown = keys.filter((key) => !(OPTIONS as string[]).includes(key))
  if (unknown.length) throw new TeamError(400, "unknown_setting", { fields: unknown.slice(0, 20).map((key) => key.slice(0, 60)) })
  const updates = given as Partial<ServerFeatureSettings>
  const { tier, settings } = await audited({ actor, area: "servers", action: "change_settings", target: guildId, details: { fields: keys.join(", ").slice(0, 200) } }, () =>
    saveGuildSettings({ guildId, actor: { id: actor.discordId, name: actor.name }, updates }), db as never)
  await Promise.allSettled([emitServerSettingsUpdate(guildId, settings, tier), notifySettingsChange(guildId), ...("lavalinkRegion" in updates ? [triggerRoutingRebalance(guildId)] : [])])
  const adjusted = keys.filter((key) => JSON.stringify(settings[key as keyof ServerFeatureSettings]) !== JSON.stringify(updates[key as keyof ServerFeatureSettings]))
  return { guildId, tier, settings: shown(settings), adjusted }
}

const planRow = (row: Db) => ({
  id: row.id as string,
  guildId: row.guildId as string,
  guildName: (row.guildName as string | null) ?? null,
  accountId: row.discordId as string,
  tier: row.tier as string,
  status: row.status as string,
  source: isGrant(row.id) ? "uplytech" : "vectobeat",
  pricePerMonth: Number(row.monthlyPrice),
  /** Null: it has no end. */
  until: hasNoEnd(row.currentPeriodEnd) ? null : new Date(row.currentPeriodEnd).toISOString(),
})

const readPlan = async ({ params: { guildId }, db }: Context) => {
  const [tier, rows, days, license] = await Promise.all([
    getGuildSubscriptionTier(guildId),
    db.subscription.findMany({ where: { guildId, status: { in: OWN_PLAN_STATUSES } }, orderBy: { updatedAt: "desc" } }) as Promise<Db[]>,
    proDaysUntil(guildId, db),
    centralPlans.plan(guildId),
  ])
  return { guildId, tier, plans: rows.map(planRow), proDaysUntil: days?.toISOString() ?? null, license: license && license.tier !== "free" ? { tier: license.tier, until: license.until, used: !rows.length && !days } : null }
}

const pageOf = (query: URLSearchParams) => Math.max(0, Math.min(1000, Math.floor(Number(query.get("page"))) || 0))

const listPlans = async ({ query, db }: Context) => {
  const page = pageOf(query)
  const where = query.get("status") === "all" ? {} : { status: { in: OWN_PLAN_STATUSES } }
  const [rows, total]: [Db[], number] = await Promise.all([db.subscription.findMany({ where, orderBy: { createdAt: "desc" }, skip: page * PAGE, take: PAGE }), db.subscription.count({ where })])
  return { plans: rows.map(planRow), total, page, pages: Math.max(1, Math.ceil(total / PAGE)) }
}

export const CENTRAL_ROUTES: Route[] = [
  { method: "GET", path: "/status", scope: "vectobeat:read", run: async () => ({ product: PRODUCT, version: 1, tiers: Object.keys(MEMBERSHIP_TIERS), at: new Date().toISOString() }) },
  { method: "GET", path: "/numbers", scope: "vectobeat:numbers:read", run: ({ db }) => readNumbers("operator", { db }) },
  { method: "GET", path: "/plans", scope: "vectobeat:plans:read", looks: { area: "plans", action: "view_plans" }, run: listPlans },
  { method: "GET", path: "/guilds/{guildId}/plan", scope: "vectobeat:plans:read", looks: { area: "plans", action: "view_plan" }, run: readPlan },
  {
    method: "PUT", path: "/guilds/{guildId}/plan", scope: "vectobeat:plans:write",
    run: async (context) => {
      const { actor, params, body, db } = context
      await givePlan({ actor, guildId: params.guildId, tier: body.tier, until: body.until, accountId: body.accountId, guildName: body.guildName }, { db })
      return readPlan(context)
    },
  },
  {
    method: "DELETE", path: "/guilds/{guildId}/plan", scope: "vectobeat:plans:write",
    run: async (context) => {
      const { actor, params, query, db } = context
      const ended = await withdrawPlan({ actor, guildId: params.guildId, when: query.get("when") ?? undefined, reason: query.get("reason") }, { db })
      return { ...(await readPlan(context)), ended }
    },
  },
  { method: "GET", path: "/guilds/{guildId}/settings", scope: "vectobeat:settings:read", looks: { area: "servers", action: "view_settings" }, run: readSettings },
  { method: "PATCH", path: "/guilds/{guildId}/settings", scope: "vectobeat:settings:write", run: writeSettings },
  {
    method: "GET", path: "/tickets", scope: "vectobeat:tickets:read", looks: { area: "tickets", action: "view_tickets" },
    run: ({ actor, query, db }) => listTickets({ status: query.get("status"), q: query.get("q"), page: pageOf(query) }, actor.discordId, db),
  },
  { method: "GET", path: "/tickets/{ticketId}", scope: "vectobeat:tickets:read", looks: { area: "tickets", action: "view_ticket" }, run: ({ params, db }) => readTicket(params.ticketId, db) },
  { method: "POST", path: "/tickets/{ticketId}/answers", scope: "vectobeat:tickets:write", run: ({ actor, params, body, db }) => answerTicket({ actor, role: ROLE, id: params.ticketId, text: body.text, status: body.status }, { db }) },
  {
    // Who of our team takes care of a ticket is decided here, so `assign` does not go through.
    method: "PATCH", path: "/tickets/{ticketId}", scope: "vectobeat:tickets:write",
    run: ({ actor, params, body, db }) => changeTicket({ actor, id: params.ticketId, status: body.status, priority: body.priority, note: body.note }, { db }),
  },
  { method: "GET", path: "/accounts", scope: "vectobeat:accounts:read", looks: { area: "people", action: "view_accounts" }, run: ({ query, db }) => findPeople(query.get("q"), db) },
  { method: "GET", path: "/accounts/{accountId}", scope: "vectobeat:accounts:read", looks: { area: "people", action: "view_account" }, run: ({ params, db }) => accountIn(params.accountId, db) },
  { method: "GET", path: "/accounts/{accountId}/invoices", scope: "vectobeat:invoices:read", looks: { area: "plans", action: "view_invoices" }, run: ({ params, db }) => listInvoices(params.accountId, db) },
]
