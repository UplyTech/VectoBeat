import { NextRequest, NextResponse } from "next/server"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { getGuildSubscriptionTier, getScaleAccountContact } from "@/lib/db"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import type { MembershipTier } from "@/lib/memberships"

const sanitize = (value?: string | null, max = 120) => {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  return trimmed.slice(0, max)
}

type RouteDeps = {
  verifyAccess?: typeof verifyControlPanelGuildAccess
  fetchTier?: typeof getGuildSubscriptionTier
  fetchContact?: typeof getScaleAccountContact
}

export const createScaleContactHandlers = (deps: RouteDeps = {}) => {
  const verifyAccess = deps.verifyAccess ?? verifyControlPanelGuildAccess
  const fetchTier = deps.fetchTier ?? getGuildSubscriptionTier
  const fetchContact = deps.fetchContact ?? getScaleAccountContact

  const getHandler = async (request: NextRequest) => {
    const guildId = sanitize(request.nextUrl.searchParams.get("guildId"), 32)
    const discordId = sanitize(request.nextUrl.searchParams.get("discordId"), 32)

    if (!guildId || !discordId) {
      return NextResponse.json({ error: "guildId_and_discordId_required" }, { status: 400 })
    }

    // The account manager contact is guild data: the caller must hold the guild
    // (own active subscription or Discord admin), not just a valid own session.
    const access = await verifyAccess(request, discordId, guildId)
    if (!access.ok) {
      return NextResponse.json({ error: access.code }, { status: access.status })
    }

    const tier = (await fetchTier(guildId)) as MembershipTier
    const plan = getPlanCapabilities(tier)
    if (!plan.features.successPod) {
      return NextResponse.json({ error: "plan_required" }, { status: 403 })
    }

    const contact = await fetchContact(guildId)
    return NextResponse.json({ contact })
  }

  return { GET: getHandler }
}

const defaultHandlers = createScaleContactHandlers()
export const GET = defaultHandlers.GET
