/** How many requests are left. */
import { NextResponse, type NextRequest } from "next/server"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { sanitize, type Tools } from "./tools"

export const readUsage = ({ verifyUser, fetchUserSubscriptions, fetchGuildTier, fetchUsage }: Tools) => async (request: NextRequest) => {
  const guildId = sanitize(request.nextUrl.searchParams.get("guildId") ?? undefined, 32)
  const discordId = sanitize(request.nextUrl.searchParams.get("discordId") ?? undefined, 32)
  if (!guildId || !discordId) {
    return NextResponse.json({ error: "guildId_and_discordId_required" }, { status: 400 })
  }

  const membership = await verifyControlPanelGuildAccess(request, discordId, guildId, { verifyUser, fetchSubscriptions: fetchUserSubscriptions, fetchTier: fetchGuildTier })
  if (!membership.ok) return NextResponse.json({ error: membership.code }, { status: membership.status })

  const plan = getPlanCapabilities(membership.tier)
  if (!plan.features.concierge) {
    return NextResponse.json({ error: "plan_required" }, { status: 403 })
  }
  const usage = await fetchUsage(guildId, 30, plan.limits.conciergeHours ?? null)
  return NextResponse.json({ usage, tier: membership.tier })
}
