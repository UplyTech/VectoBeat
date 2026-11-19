import { type NextRequest, NextResponse } from "next/server"
import { revokeSessionByHash, revokeUserSession } from "./db"
import { requireUser } from "./route-guards"
import { hashSessionToken } from "./session"

const parseJsonBody = async (request: NextRequest) => {
  try {
    return await request.json()
  } catch {
    return null
  }
}

const SESSION_COOKIES = ["discord_token", "discord_user_id", "discord_id", "discordId", "discord_pkce_verifier", "discord_pkce_redirect"]

/**
 * Ends sessions of the caller only (R6-7):
 * - with `sessionId`: another session of the same account, only for a
 *   confirmed session or user key of exactly that account (requireUser; a
 *   session with an open 2FA challenge does not count);
 * - otherwise: the session of the caller's own cookie token, also while its
 *   2FA challenge is open (the token proves it, no further check needed).
 * The session cookies are cleared either way.
 */
export const handleLogout = async (request: NextRequest) => {
  const payload = await parseJsonBody(request)
  const cookieStore = request.cookies

  const discordId = (() => {
    if (payload && typeof payload.discordId === "string" && payload.discordId.trim().length) {
      return payload.discordId.trim()
    }
    const fromCookie = cookieStore.get("discord_user_id")?.value
    return fromCookie && fromCookie.trim().length ? fromCookie : null
  })()

  const providedSessionId =
    payload && typeof payload.sessionId === "string" && payload.sessionId.trim().length ? payload.sessionId.trim() : null

  let revoked = false
  if (discordId && providedSessionId) {
    const guard = await requireUser(request, discordId)
    if (!guard.ok) return guard.response
    revoked = await revokeUserSession(guard.discordId, providedSessionId)
  } else {
    const sessionToken = cookieStore.get("discord_token")?.value
    if (discordId && sessionToken) {
      const sessionHash = hashSessionToken(sessionToken)
      revoked = await revokeSessionByHash(discordId, sessionHash)
    }
  }

  const response = NextResponse.json({ success: true, revoked })
  SESSION_COOKIES.forEach((cookieName) => response.cookies.delete(cookieName))
  return response
}
