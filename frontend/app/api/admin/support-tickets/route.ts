import { NextRequest, NextResponse } from "next/server"
import { listContactMessages } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "tickets", "see", discordId)
  if (!guard.ok) return guard.response

  const tickets = await listContactMessages({ scope: "ticket" })
  return NextResponse.json({ tickets })
}
