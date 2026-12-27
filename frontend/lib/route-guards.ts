import { NextResponse, type NextRequest } from "next/server"
import { verifyRequestForUser } from "./auth"
import { getUserRole } from "./db"
import { isSameOriginRequest } from "./same-origin"
import { isTeamRole, may, type Level, type TeamArea, type TeamRole } from "./team/roles"

const STAFF_ROLES = new Set(["admin", "operator"])

/**
 * The discordId a request speaks for: an explicit value (query/body) first,
 * then the session cookies set by the Discord login. It is only a claim;
 * requireUser/requireStaff check it against the session token or user key.
 */
export const claimedDiscordId = (request: NextRequest, explicit?: unknown) => {
  if (typeof explicit === "string" && explicit.trim()) return explicit.trim()
  const fromQuery = request.nextUrl.searchParams.get("discordId")?.trim()
  if (fromQuery) return fromQuery
  return request.cookies.get("discord_user_id")?.value?.trim() || request.cookies.get("discord_id")?.value?.trim() || ""
}

type Verified = Awaited<ReturnType<typeof verifyRequestForUser>>

type Guard =
  | { ok: true; discordId: string; user: Verified["user"]; sessionHash: string | null; twoFactorPending: boolean }
  | { ok: false; response: NextResponse }

type GuardOptions = {
  /** Only for the 2FA challenge: accept a session whose challenge is still open. */
  allowTwoFactorPending?: boolean
}

/**
 * The caller must hold a valid session or user key for exactly this
 * discordId. A session whose 2FA challenge is still open is refused (401,
 * `two_factor_required`) unless the route explicitly allows it.
 */
export const requireUser = async (
  request: NextRequest,
  explicitDiscordId?: unknown,
  options: GuardOptions = {},
): Promise<Guard> => {
  const discordId = claimedDiscordId(request, explicitDiscordId)
  if (!discordId) {
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) }
  }
  const auth = await verifyRequestForUser(request, discordId, {}, { allowTwoFactorPending: options.allowTwoFactorPending })
  if (!auth.valid) {
    const error = auth.twoFactorPending ? "two_factor_required" : "unauthorized"
    return { ok: false, response: NextResponse.json({ error }, { status: 401 }) }
  }
  return { ok: true, discordId, user: auth.user, sessionHash: auth.sessionHash, twoFactorPending: Boolean(auth.twoFactorPending) }
}

export const isStaffRole = (role: string | null | undefined) => STAFF_ROLES.has(String(role ?? ""))

/** A verified caller whose DB role is admin or operator. */
export const requireStaff = async (request: NextRequest, explicitDiscordId?: unknown): Promise<Guard> => {
  const guard = await requireUser(request, explicitDiscordId)
  if (!guard.ok) return guard
  if (!isStaffRole(await getUserRole(guard.discordId))) {
    return { ok: false, response: NextResponse.json({ error: "forbidden" }, { status: 403 }) }
  }
  return guard
}

export type TeamGuard = Extract<Guard, { ok: true }> & { role: TeamRole; name: string }

/**
 * A verified caller of the VectoBeat team whose role may see or change this
 * area (lib/team/roles.ts). Changes also have to come from our own pages.
 */
export const requireTeam = async (
  request: NextRequest,
  area: TeamArea,
  level: Level,
  explicitDiscordId?: unknown,
): Promise<TeamGuard | Extract<Guard, { ok: false }>> => {
  const guard = await requireUser(request, explicitDiscordId)
  if (!guard.ok) return guard
  const role = await getUserRole(guard.discordId)
  if (!isTeamRole(role) || !may(role, area, level) || (level === "change" && !isSameOriginRequest(request))) {
    return { ok: false, response: NextResponse.json({ error: "forbidden" }, { status: 403 }) }
  }
  return { ...guard, role, name: guard.user?.displayName?.trim() || guard.user?.username?.trim() || "VectoBeat" }
}
