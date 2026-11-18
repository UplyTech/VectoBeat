import { type NextRequest, NextResponse } from "next/server"
import { markSessionTwoFactorVerified } from "@/lib/db"
import { checkTwoFactorCode, twoFactorFailureInit } from "@/lib/two-factor-check"
import { requireUser } from "@/lib/route-guards"

/**
 * Login step two. The only route that accepts a session whose 2FA challenge
 * is still open; a valid code marks exactly this session as confirmed on the
 * server. Attempt limit and replay guard: lib/two-factor-check.ts.
 */
export async function POST(request: NextRequest) {
  try {
    const { discordId, token } = await request.json()
    if (!discordId || !token) {
      return NextResponse.json({ error: "discordId and token are required" }, { status: 400 })
    }

    const guard = await requireUser(request, discordId, { allowTwoFactorPending: true })
    if (!guard.ok) return guard.response

    const result = await checkTwoFactorCode(guard.discordId, token, { requireEnabled: true })
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, twoFactorFailureInit(result))
    }

    if (guard.sessionHash && !(await markSessionTwoFactorVerified(guard.discordId, guard.sessionHash))) {
      return NextResponse.json({ error: "Failed to verify code" }, { status: 500 })
    }

    return NextResponse.json({ verified: true })
  } catch (error) {
    console.error("[VectoBeat] Failed to complete two-factor challenge:", error)
    return NextResponse.json({ error: "Failed to verify code" }, { status: 500 })
  }
}
