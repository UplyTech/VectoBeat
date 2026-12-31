import { NextResponse } from "next/server"
import { emitServerSettingsUpdate } from "../server-settings-sync"
import { getGuildSubscriptionTier } from "../db"
import { notifySettingsChange, triggerRoutingRebalance } from "../bot-status"
import { MEMBERSHIP_TIERS } from "../memberships"
import { getPrismaClient } from "../prisma"
import { SERVER_FEATURE_GROUPS, type ServerFeatureSettings } from "../server-settings"
import { saveGuildSettings, settingsWith } from "../settings-save"
import { HIDDEN_SETTINGS } from "../support/access"
import { proDaysUntil } from "../community/pro-days"
import { audited, auditTeam, type TeamActor } from "../team/audit"
import { TeamError, teamAnswer } from "../team/errors"
import { readNumbers } from "../team/numbers"
import { findPeople, readPerson } from "../team/people"
import type { TeamArea } from "../team/roles"
import { answerTicket, changeTicket, listTickets, readTicket, teamDb, type Db } from "../team/tickets"
import { logError } from "../utils/error-handling"
import { AssertionRefused, checkAssertion, createKeySource, type Caller, type KeySource } from "./assertion"
import { readLimited } from "./body"
import { PRODUCT, uplytech, type UplytechConfig } from "./config"
import { hasNoEnd, isGrant } from "./grant-id"
import { givePlan, OWN_PLAN_STATUSES, withdrawPlan } from "./grants"
import { centralPlans } from "./plans"
import { note, sharedStore, type Store } from "./store"

/**
 * The way in for UplyTech: /api/central/v1. Every address stands in CENTRAL_ROUTES with the right
 * it needs, everything else does not exist. The work is done by the code of the team area, and
 * the log of the team names "UplyTech" together with the ID of the person over there.
 * Described in docs/central-api.openapi.json.
 */
export const BASE = "/api/central/v1"
/** Role of answers in a conversation. The person belongs to UplyTech, not to our list of roles. */
const ROLE = "support"
const PAGE = 50

type Context = { actor: TeamActor; params: Record<string, string>; query: URLSearchParams; body: Record<string, unknown>; db: Db }
type Route = {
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

const accountIn = async (id: string, db: Db) => {
  const person = await readPerson(id, db)
  const linked: Db | null = await db.uplytechAccount.findUnique({ where: { discordId: id } })
  return { ...person, uplytechAccount: linked ? { id: linked.accountId as string, since: new Date(linked.linkedAt).toISOString() } : null }
}

/** Invoices stay with Stripe. Sums and states only, no address. */
const listInvoices = async (id: string, db: Db) => {
  if (!(await db.userProfile.findUnique({ where: { discordId: id }, select: { discordId: true } }))) throw new TeamError(404, "not_found")
  const contact: Db | null = await db.userContact.findUnique({ where: { discordId: id }, select: { stripeCustomerId: true } })
  if (!contact?.stripeCustomerId) return { invoices: [] }
  try {
    const { stripe } = await import("../stripe")
    const { data } = await stripe.invoices.list({ customer: contact.stripeCustomerId, limit: 100 })
    return { invoices: data.map((invoice) => ({ id: invoice.id, number: invoice.number, status: invoice.status, currency: invoice.currency, total: invoice.total, paid: invoice.amount_paid, createdAt: new Date(invoice.created * 1000).toISOString(), dueAt: invoice.due_date ? new Date(invoice.due_date * 1000).toISOString() : null })) }
  } catch (error) {
    logError("[VectoBeat] Invoices for UplyTech not loaded:", new Error(error instanceof Error ? error.name : "unknown"))
    throw new TeamError(502, "service_away")
  }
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

const FORMS: Record<string, RegExp> = { guildId: /^\d{5,20}$/, accountId: /^\d{5,20}$/, ticketId: /^[\w-]{1,64}$/ }
/** The parts of an address, or null when it does not fit. */
const matchPath = (pattern: string, path: string): Record<string, string> | null => {
  const wanted = pattern.split("/")
  const given = path.split("/")
  if (wanted.length !== given.length) return null
  const params: Record<string, string> = {}
  for (const [index, part] of wanted.entries()) {
    const name = /^\{(\w+)\}$/.exec(part)?.[1]
    if (!name) {
      if (part !== given[index]) return null
    } else if (!FORMS[name].test(given[index])) return null
    else params[name] = given[index]
  }
  return params
}
export const findRoute = (path: string) => CENTRAL_ROUTES.flatMap((route) => {
  const params = matchPath(route.path, path)
  return params ? [{ route, params }] : []
})

/** Seconds to wait, 0 when there is room. Shared with the public API: 100 requests a minute. */
const defaultLimit = async (key: string) => {
  // Loaded late, because the module connects to Redis at once.
  const { apiRateLimiter } = await import("../rate-limit")
  try {
    await apiRateLimiter.consume(`central:${key}`)
    return 0
  } catch (refusal) {
    return Math.max(1, Math.ceil((Number((refusal as { msBeforeNext?: number })?.msBeforeNext) || 60_000) / 1000))
  }
}

let source: { url: string; keys: KeySource } | null = null
export const keysFrom = (url: string) => (source?.url === url ? source : (source = { url, keys: createKeySource(url) })).keys

type Deps = { config?: UplytechConfig | null; keys?: KeySource; store?: Store; limit?: (_key: string) => Promise<number>; db?: Db; routes?: Route[] }
const refuse = (status: number, error: string, headers: Record<string, string> = {}, more: Record<string, unknown> = {}) => NextResponse.json({ error, ...more }, { status, headers: { "Cache-Control": "no-store", ...headers } })

export const handleCentral = async (request: Request, deps: Deps = {}): Promise<Response> => {
  const config = deps.config === undefined ? uplytech() : deps.config
  // Switched off looks the same as not there.
  if (!config?.central) return refuse(404, "not_found")
  const { store = sharedStore, limit = defaultLimit } = deps
  const url = new URL(request.url)

  let caller: Caller
  try {
    caller = await checkAssertion({ authorization: request.headers.get("authorization"), method: request.method, path: url.pathname }, { config: config.central, keys: deps.keys ?? keysFrom(config.central.jwksUrl), store })
  } catch (error) {
    if (!(error instanceof AssertionRefused)) throw error
    logError("[VectoBeat] Request to the central interface refused:", new Error(error.reason))
    return error.status === 503 ? refuse(503, "unavailable", { "Retry-After": "30" }) : refuse(401, "unauthorized", { "WWW-Authenticate": "Bearer" })
  }

  const wait = await limit(caller.sub)
  if (wait) return refuse(429, "rate_limited", { "Retry-After": String(wait) })

  const found = findRoute(url.pathname.slice(BASE.length))
  if (!found.length) return refuse(404, "not_found")
  const hit = found.find(({ route }) => route.method === request.method)
  if (!hit) return refuse(405, "method_not_allowed", { Allow: found.map(({ route }) => route.method).join(", ") })
  const { route, params } = hit
  if (!caller.scopes.has(route.scope)) return refuse(403, "missing_scope", {}, { scope: route.scope })
  // A pass for one server opens nothing else.
  if (caller.guild && caller.guild !== params.guildId) return refuse(403, "other_guild")

  let body: Record<string, unknown> = {}
  if (route.method !== "GET" && route.method !== "DELETE") {
    const raw = await readLimited(request)
    if (raw === null) return refuse(413, "too_large")
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("no object")
      body = parsed as Record<string, unknown>
    } catch {
      return refuse(400, "invalid_json")
    }
  }

  const actor: TeamActor = { discordId: `uplytech:${caller.sub}`, name: "UplyTech" }
  void note("central", route.path, store)
  return teamAnswer(async () => {
    const db = deps.db ?? (getPrismaClient() ? teamDb() : null)
    if (!db) throw new TeamError(503, "no_database")
    if (route.looks) await auditTeam(actor, route.looks.area, route.looks.action, params.guildId ?? params.ticketId ?? params.accountId ?? null, undefined, db as never)
    return route.run({ actor, params, query: url.searchParams, body, db })
  })
}
