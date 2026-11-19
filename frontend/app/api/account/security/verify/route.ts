import { type NextRequest, NextResponse } from "next/server"
import { getUserSecurity, revokeOtherSessions, updateUserSecurity } from "@/lib/db"
import { checkTwoFactorCode, twoFactorFailureInit } from "@/lib/two-factor-check"
import { requireUser } from "@/lib/route-guards"

/** Setup step two: a valid code for the secret from setup turns 2FA on. */
export async function POST(request: NextRequest) {
  try {
    const { discordId, token } = await request.json()
    if (!discordId || !token) {
      return NextResponse.json({ error: "discordId and token are required" }, { status: 400 })
    }

    const guard = await requireUser(request, discordId)
    if (!guard.ok) return guard.response

    const security = await getUserSecurity(discordId)
    if (security.twoFactorEnabled) {
      return NextResponse.json({ error: "Two-factor authentication is already enabled" }, { status: 409 })
    }
    if (!security.twoFactorSecret) {
      return NextResponse.json({ error: "Two-factor setup not initiated" }, { status: 400 })
    }

    const result = await checkTwoFactorCode(discordId, token, { requireEnabled: false, sessionHash: guard.sessionHash, sessionConfirmed: true })
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, twoFactorFailureInit(result))
    }

    await updateUserSecurity(discordId, { twoFactorEnabled: true })
    // R6-4: every other session (possibly a stolen cookie) ends now; the
    // owner signs in again with Discord and the new code.
    const revokedSessions = await revokeOtherSessions(discordId, guard.sessionHash)

    return NextResponse.json({ verified: true, revokedSessions })
  } catch (error) {
    console.error("[VectoBeat] Failed to verify 2FA code:", error)
    return NextResponse.json({ error: "Failed to verify code" }, { status: 500 })
  }
}
