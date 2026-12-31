import { NextResponse, type NextRequest } from "next/server"
import { getTwoFactorAttemptState } from "../db"
import { requireTeam, type TeamGuard } from "../route-guards"
import { isJsonRequest } from "../same-origin"
import { auditTeam } from "../team/audit"
import { TeamError } from "../team/errors"
import type { Level } from "../team/roles"
import { teamDb, type Db } from "../team/tickets"
import { checkTwoFactorCode, twoFactorFailureInit } from "../two-factor-check"

/** Who gets to the settings: the right role, from our own pages, signed in with a session that has confirmed a 2FA code within ten minutes. */
export const CONFIRMED_MS = 10 * 60_000
type Guarded = { ok: true; guard: TeamGuard & { sessionHash: string }; until?: string } | { ok: false; response: NextResponse }

const refuse = (error: string, status: number, init: ResponseInit = {}) => ({ ok: false as const, response: NextResponse.json({ error }, { ...init, status, headers: { "Cache-Control": "no-store", ...init.headers } }) })

type Limit = (_key: string, _points: number) => Promise<boolean>
const withinLimit: Limit = async (key, points) => {
  const { apiRateLimiter } = await import("../rate-limit")
  return apiRateLimiter.consume(key, points).then(() => true, () => false)
}
export type AccessDeps = { db?: Db; now?: () => Date; limit?: Limit; twoFactor?: typeof getTwoFactorAttemptState }

/** Role, origin and limit. A key of an account is not enough: it has no session that could confirm anything. */
const enter = async (request: NextRequest, level: Level, discordId: unknown, points: number, deps: AccessDeps): Promise<Guarded> => {
  const guard = await requireTeam(request, "settings", level, discordId)
  if (!guard.ok) return guard
  if (request.method !== "GET" && !isJsonRequest(request)) return refuse("forbidden", 403)
  if (!guard.sessionHash) return refuse("session_needed", 403)
  if (!(await (deps.limit ?? withinLimit)(`settings:${guard.discordId}`, points))) return refuse("too_many_requests", 429, { headers: { "Retry-After": "60" } })
  return { ok: true, guard: { ...guard, sessionHash: guard.sessionHash } }
}

const hasTwoFactor = async (discordId: string, deps: AccessDeps) => {
  const state = await (deps.twoFactor ?? getTwoFactorAttemptState)(discordId)
  return Boolean(state?.enabled && state.secret)
}

/** Every route of the settings asks this first. */
export const requireSettings = async (request: NextRequest, level: Level, { discordId, points = 1, ...deps }: AccessDeps & { discordId?: unknown; points?: number } = {}): Promise<Guarded> => {
  const entered = await enter(request, level, discordId, points, deps)
  if (!entered.ok) return entered
  const { guard } = entered
  if (!(await hasTwoFactor(guard.discordId, deps))) return refuse("two_factor_setup", 403)
  const row: Db | null = await (deps.db ?? teamDb()).settingAccess.findUnique({ where: { sessionHash: guard.sessionHash } })
  const now = deps.now?.() ?? new Date()
  if (!row || row.discordId !== guard.discordId || !(new Date(row.until) > now)) return refuse("two_factor_code", 403)
  return { ...entered, until: new Date(row.until).toISOString() }
}

/** Checks a code with the same limits and locks as a sign-in, and opens the settings for this session. */
export const confirmSettings = async (request: NextRequest, body: Record<string, unknown>, { check = checkTwoFactorCode, ...deps }: AccessDeps & { check?: typeof checkTwoFactorCode } = {}): Promise<NextResponse> => {
  const entered = await enter(request, "change", body.discordId, 5, deps)
  if (!entered.ok) return entered.response
  const { discordId, sessionHash } = entered.guard
  if (!(await hasTwoFactor(discordId, deps))) return refuse("two_factor_setup", 403).response
  const result = await check(discordId, body.code, { requireEnabled: true, sessionHash, sessionConfirmed: true })
  if (!result.ok) return refuse(result.status === 401 ? "unauthorized" : result.status === 400 ? "code_wrong" : "code_locked", result.status, twoFactorFailureInit(result)).response
  const db = deps.db ?? teamDb()
  const now = deps.now?.() ?? new Date()
  const until = new Date(now.getTime() + CONFIRMED_MS)
  await auditTeam(entered.guard, "settings", "settings_open", null, undefined, db as never)
  await db.settingAccess.deleteMany({ where: { until: { lt: now } } })
  await db.settingAccess.upsert({ where: { sessionHash }, update: { discordId, until }, create: { sessionHash, discordId, until } })
  return NextResponse.json({ until: until.toISOString() }, { headers: { "Cache-Control": "no-store" } })
}

/** Closes the settings again before the ten minutes are over. */
export const leaveSettings = (sessionHash: string, db: Db = teamDb()) => db.settingAccess.deleteMany({ where: { sessionHash } })

export const mayBackUp = (role: string) => {
  if (role !== "admin") throw new TeamError(403, "owner_only")
}
