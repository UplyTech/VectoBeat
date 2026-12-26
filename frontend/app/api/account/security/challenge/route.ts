import { type NextRequest, NextResponse } from "next/server"
import { markSessionTwoFactorVerified } from "@/lib/db"
import { checkTwoFactorCode, twoFactorFailureInit } from "@/lib/two-factor-check"
import { recordUserLogin } from "@/lib/login-events"
import { requireUser } from "@/lib/route-guards"

/**
 * Login step two. The only route that accepts a session whose 2FA challenge
 * is still open; a valid code marks exactly this session as confirmed on the
 * server. Attempt limits (per session and per account) and replay guard:
 * lib/two-factor-check.ts.
 */
export async function POST(request: NextRequest) {
  try {
    const { discordId, token } = await request.json()
    if (!discordId || !token) {
      return NextResponse.json({ error: "discordId and token are required" }, { status: 400 })
    }

    const guard = await requireUser(request, discordId, { allowTwoFactorPending: true })
    if (!guard.ok) return guard.response

    // The session has its own limit and is revoked when it runs out.
    const result = await checkTwoFactorCode(guard.discordId, token, {
      requireEnabled: true,
      sessionHash: guard.sessionHash,
      // A confirmed session may lift the hard lock (R6-1); a pending one signs in.
      sessionConfirmed: !guard.twoFactorPending,
      signIn: guard.twoFactorPending,
      allowBackupCode: true,
    })
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, twoFactorFailureInit(result))
    }

    if (guard.sessionHash && !(await markSessionTwoFactorVerified(guard.discordId, guard.sessionHash))) {
      return NextResponse.json({ error: "Failed to verify code" }, { status: 500 })
    }

    // M9: the sign-in is complete only now. A confirmed session that only
    // re-checks a code (lifting the hard lock) is not a new sign-in.
    if (guard.twoFactorPending) {
      await recordUserLogin(request, guard.discordId)
    }

    return NextResponse.json({ verified: true })
  } catch (error) {
    console.error("[VectoBeat] Failed to complete two-factor challenge:", error)
    return NextResponse.json({ error: "Failed to verify code" }, { status: 500 })
  }
}
