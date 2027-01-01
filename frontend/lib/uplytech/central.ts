import { NextResponse } from "next/server"
import { getPrismaClient } from "../prisma"
import { auditTeam, type TeamActor } from "../team/audit"
import { TeamError, teamAnswer } from "../team/errors"
import { teamDb, type Db } from "../team/tickets"
import { logError } from "../utils/error-handling"
import { AssertionRefused, checkAssertion, createKeySource, type Caller, type KeySource } from "./assertion"
import { readLimited } from "./body"
import { uplytech, type UplytechConfig } from "./config"
import { note, sharedStore, type Store } from "./store"
import type { Route } from "./central-routes"
import { findRoute, BASE } from "./central-matching"

export { CENTRAL_ROUTES } from "./central-routes"
export { BASE, findRoute } from "./central-matching"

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
