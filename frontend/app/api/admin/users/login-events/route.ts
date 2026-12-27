import { type NextRequest, NextResponse } from "next/server"
import { recordAccountSecurityAudit } from "@/lib/db"
import { loginEventsFor } from "@/lib/login-events"
import { requireTeam } from "@/lib/route-guards"

/**
 * UplyTech staff only (M9): the sign-in history of one account, e.g. for a
 * support case about a taken-over account. Like the 2FA unlock, a lasting
 * audit entry (staff id, target, time) is written first; if that fails
 * nothing is shown.
 */
export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "people", "see")
  if (!guard.ok) return guard.response
  const targetId = request.nextUrl.searchParams.get("targetId")?.trim() ?? ""
  if (!/^\d{5,32}$/.test(targetId)) {
    return NextResponse.json({ error: "targetId is required" }, { status: 400 })
  }
  try {
    await recordAccountSecurityAudit({
      targetId,
      actorId: guard.discordId,
      action: "login_events_view",
      description: "Staff viewed the sign-in history of the account",
    })
  } catch (error) {
    console.error("[VectoBeat] Login events not shown, audit entry failed:", error)
    return NextResponse.json({ error: "Audit log unavailable" }, { status: 503 })
  }
  try {
    const events = await loginEventsFor(targetId)
    return NextResponse.json({ targetId, events }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[VectoBeat] Failed to load login events for staff:", error)
    return NextResponse.json({ error: "Failed to load login events" }, { status: 500 })
  }
}
