import { type NextRequest, NextResponse } from "next/server"
import { unlockTwoFactor } from "@/lib/db"
import { requireStaff } from "@/lib/route-guards"

/**
 * Staff only (R6-1): lifts the 2FA lock of an account after the owner was
 * verified out of band (support ticket). Resets the failures in a row, the
 * window counter and any backoff lock; the owner then signs in with a code.
 */
export async function POST(request: NextRequest) {
  try {
    const { discordId, targetId } = await request.json()
    const guard = await requireStaff(request, discordId)
    if (!guard.ok) return guard.response
    if (typeof targetId !== "string" || !/^\d{5,32}$/.test(targetId)) {
      return NextResponse.json({ error: "targetId is required" }, { status: 400 })
    }
    const unlocked = await unlockTwoFactor(targetId)
    console.info(`[VectoBeat] 2FA lock lifted for ${targetId} by staff ${guard.discordId}`)
    return NextResponse.json({ success: true, unlocked })
  } catch (error) {
    console.error("[VectoBeat] Failed to lift 2FA lock:", error)
    return NextResponse.json({ error: "Failed to lift 2FA lock" }, { status: 500 })
  }
}
