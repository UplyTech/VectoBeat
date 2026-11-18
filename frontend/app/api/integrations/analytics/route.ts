import { type NextRequest, NextResponse } from "next/server"
import { verifyRequestForUser } from "@/lib/auth"
import { ACTIVE_SUBSCRIPTION_STATUSES, getUserSubscriptions, type SubscriptionSummary } from "@/lib/db"
import { getAnalyticsOverview, toPublicAnalytics } from "@/lib/metrics"
import type { MembershipTier } from "@/lib/memberships"
import { getPlanCapabilities } from "@/lib/plan-capabilities"

type IntegrationAnalyticsDeps = {
  verifyUser?: typeof verifyRequestForUser
  fetchSubscriptions?: typeof getUserSubscriptions
  loadAnalytics?: typeof getAnalyticsOverview
}

export const createIntegrationAnalyticsHandler = (deps: IntegrationAnalyticsDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const fetchSubscriptions = deps.fetchSubscriptions ?? getUserSubscriptions
  const loadAnalytics = deps.loadAnalytics ?? getAnalyticsOverview

  return async (request: NextRequest) => {
    const discordId = request.nextUrl.searchParams.get("discordId")
    if (!discordId) {
      return NextResponse.json({ error: "discordId query param required" }, { status: 400 })
    }

    const verification = await verifyUser(request, discordId)
    if (!verification.valid) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    }

    const subscriptions = await fetchSubscriptions(discordId)
    const hasIntegrationAccess = subscriptions.some((sub: SubscriptionSummary) => {
      const plan = getPlanCapabilities(sub.tier as MembershipTier)
      return plan.serverSettings.exportWebhooks
    })
    if (!hasIntegrationAccess) {
      return NextResponse.json({ error: "pro_required" }, { status: 403 })
    }

    // The caller's own guilds: those with an active subscription of this user.
    const ownGuildIds = new Set(
      subscriptions
        .filter((sub) =>
          ACTIVE_SUBSCRIPTION_STATUSES.includes(sub.status as (typeof ACTIVE_SUBSCRIPTION_STATUSES)[number]),
        )
        .map((sub) => sub.discordServerId),
    )

    // Site-wide figures as on /stats (counts only, paths without query), plus
    // the voice connections of the caller's own guilds. Names and channels of
    // other guilds are never included.
    const analytics = await loadAnalytics()
    const ownVoiceConnections = (analytics.activeVoiceConnections ?? []).filter((entry) =>
      ownGuildIds.has(entry.guildId),
    )

    return NextResponse.json({
      analytics: { ...toPublicAnalytics(analytics), activeVoiceConnections: ownVoiceConnections },
      generatedAt: new Date().toISOString(),
    })
  }
}

export const GET = createIntegrationAnalyticsHandler()
