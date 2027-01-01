/** How many requests are left. */
import { NextRequest, NextResponse } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import type { MembershipTier } from "@/lib/memberships"
import { sanitize, type Tools } from "./tools"

export const readUsage = ({ resolveSecrets, fetchTier, fetchUsage }: Tools) => async (request: NextRequest) => {
  const secrets = await resolveSecrets()
  if (!authorizeRequest(request, secrets)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  const action = sanitize(request.nextUrl.searchParams.get("action"), 16).toLowerCase() || "usage"
  const guildId = sanitize(request.nextUrl.searchParams.get("guildId"), 32)
  if (!guildId) {
    return NextResponse.json({ error: "guildId_required" }, { status: 400 })
  }
  if (action !== "usage") {
    return NextResponse.json({ error: "unsupported_action" }, { status: 400 })
  }

  const tier = (await fetchTier(guildId)) as MembershipTier
  const plan = getPlanCapabilities(tier)
  if (!plan.features.concierge) {
    return NextResponse.json({ error: "plan_required" }, { status: 403 })
  }

  const usage = await fetchUsage(guildId, 30, plan.limits.conciergeHours ?? null)
  return NextResponse.json({ usage, tier })
}
