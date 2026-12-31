import { type NextRequest, NextResponse } from "next/server"
import { loginEventsFor } from "@/lib/login-events"
import { requireUser } from "@/lib/route-guards"

/**
 * The caller's own sign-in history (M9). requireUser binds the discordId to
 * the session or user key, so a foreign id is refused with 401. Only rows of
 * exactly that account are read.
 */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  try {
    const events = await loginEventsFor(guard.discordId)
    return NextResponse.json({ events }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[VectoBeat] Failed to load own login events:", error)
    return NextResponse.json({ error: "Failed to load login events" }, { status: 500 })
  }
}
