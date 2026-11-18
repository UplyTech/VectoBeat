import { NextResponse, type NextRequest } from "next/server"
import { verifyRequestForUser } from "./auth"
import { getUserRole } from "./db"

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

type Guard =
  | { ok: true; discordId: string; user: Awaited<ReturnType<typeof verifyRequestForUser>>["user"] }
  | { ok: false; response: NextResponse }

/** The caller must hold a valid session or user key for exactly this discordId. */
export const requireUser = async (request: NextRequest, explicitDiscordId?: unknown): Promise<Guard> => {
  const discordId = claimedDiscordId(request, explicitDiscordId)
  if (!discordId) {
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) }
  }
  const auth = await verifyRequestForUser(request, discordId)
  if (!auth.valid) {
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) }
  }
  return { ok: true, discordId, user: auth.user }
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
