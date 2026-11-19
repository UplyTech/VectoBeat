import { type NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/route-guards"
import { ACCOUNT_DELETION_CONFIRMATION, deleteUserAccount } from "@/lib/account-deletion"
import { logError } from "@/lib/utils/error-handling"
import { isJsonRequest, isSameOriginRequest } from "@/lib/same-origin"

const SESSION_COOKIES = ["discord_token", "discord_user_id", "discord_id", "discordId", "discord_pkce_verifier", "discord_pkce_redirect"]

type DeleteDeps = {
  guard?: typeof requireUser
  remove?: typeof deleteUserAccount
}

/**
 * Deletes the caller's own account (review M4). Needs a confirmed browser
 * session of exactly that account (no user key: it cannot be revoked, so a
 * leaked key must not be able to delete; security review S5; a session with
 * an open 2FA challenge is refused by requireUser) and the typed
 * confirmation "DELETE".
 * A running paid plan answers 409; it has to be cancelled first.
 */
export const createAccountDeleteHandler = (deps: DeleteDeps = {}) => {
  const guard = deps.guard ?? requireUser
  const remove = deps.remove ?? deleteUserAccount

  return async (request: NextRequest) => {
    // Security S6: only same-origin JSON (JSON forces a CORS preflight).
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ error: "cross_origin_forbidden" }, { status: 403 })
    }
    if (!isJsonRequest(request)) {
      return NextResponse.json({ error: "json_required" }, { status: 415 })
    }
    let body: Record<string, unknown> | null = null
    try {
      body = await request.json()
    } catch {
      body = null
    }
    const auth = await guard(request, body?.discordId)
    if (!auth.ok) return auth.response
    if (!auth.sessionHash) {
      return NextResponse.json({ error: "session_required" }, { status: 401 })
    }
    if (body?.confirmation !== ACCOUNT_DELETION_CONFIRMATION) {
      return NextResponse.json({ error: "confirmation_required" }, { status: 400 })
    }

    try {
      const result = await remove(auth.discordId)
      if (!result.ok) {
        const status = result.reason === "active_subscription" ? 409 : 503
        return NextResponse.json({ error: result.reason }, { status })
      }
      const response = NextResponse.json({ deleted: true })
      SESSION_COOKIES.forEach((name) => response.cookies.delete(name))
      return response
    } catch (error) {
      logError("[VectoBeat] Account deletion failed:", error)
      return NextResponse.json({ error: "deletion_failed" }, { status: 500 })
    }
  }
}

export const POST = createAccountDeleteHandler()
