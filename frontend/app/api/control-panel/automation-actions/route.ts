import { type NextRequest, NextResponse } from "next/server"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { getAutomationActionsForGuild } from "@/lib/db"
import { getPlanCapabilities } from "@/lib/plan-capabilities"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  const guildId = request.nextUrl.searchParams.get("guildId")
  const limitParam = request.nextUrl.searchParams.get("limit")
  if (!discordId || !guildId) {
    return NextResponse.json({ error: "discordId_and_guildId_required" }, { status: 400 })
  }

  const access = await verifyControlPanelGuildAccess(request, discordId, guildId)
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  const plan = getPlanCapabilities(access.tier)
  if (plan.serverSettings.maxAutomationLevel === "off") {
    return NextResponse.json({ error: "growth_required" }, { status: 403 })
  }

  const limit = limitParam ? Number(limitParam) : 50
  const actions = await getAutomationActionsForGuild(guildId, Number.isFinite(limit) ? limit : 50)
  return NextResponse.json({ actions })
}
