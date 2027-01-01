import { NextResponse, type NextRequest } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import { verifyRequestForUser } from "@/lib/auth"
import { getUserSubscriptions, type SubscriptionSummary } from "@/lib/db"
import { getQueueSnapshot } from "@/lib/queue-sync-store"
import type { MembershipTier } from "@/lib/memberships"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { getApiKeySecrets } from "@/lib/api-keys"
import { buildGuildAnalytics } from "./_parts/guild"

const AUTH_TOKEN_TYPES = ["control_panel", "server_settings", "status_api", "status_events", "analytics"]

const isAuthorizedByToken = async (request: NextRequest) => {
  const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: true })
  return authorizeRequest(request, secrets, {
    allowLocalhost: true,
    headerKeys: ["authorization", "x-api-key", "x-server-settings-key", "x-status-key", "x-analytics-key"],
  })
}

type RouteDeps = {
  verifyUser?: typeof verifyRequestForUser
  fetchSubscriptions?: typeof getUserSubscriptions
  fetchQueueSnapshot?: typeof getQueueSnapshot
}

export const createAnalyticsHandlers = (deps: RouteDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const fetchSubscriptions = deps.fetchSubscriptions ?? getUserSubscriptions
  const fetchQueueSnapshot = deps.fetchQueueSnapshot ?? getQueueSnapshot

  const getHandler = async (request: NextRequest) => {
    const discordId = request.nextUrl.searchParams.get("discordId")
    const guildId = request.nextUrl.searchParams.get("guildId")
    const tokenAuthorized = await isAuthorizedByToken(request)
    if (!guildId || (!discordId && !tokenAuthorized)) {
      return NextResponse.json({ error: "discordId and guildId required" }, { status: 400 })
    }

    if (!tokenAuthorized) {
      const verification = await verifyUser(request, discordId!)
      if (!verification.valid) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 })
      }

      const subscriptions = await fetchSubscriptions(discordId!)
      const guildSubscription = subscriptions.find(
        (sub: SubscriptionSummary) => sub.discordServerId === guildId && sub.status === "active",
      )
      if (!guildSubscription) {
        return NextResponse.json({ error: "guild_not_found" }, { status: 404 })
      }
      const plan = getPlanCapabilities(guildSubscription.tier as MembershipTier)
      if (plan.serverSettings.maxAnalyticsMode === "basic") {
        return NextResponse.json({ error: "starter_required" }, { status: 403 })
      }
    }

    const snapshot = await fetchQueueSnapshot(guildId)
    const analytics = buildGuildAnalytics(guildId, snapshot)
    return NextResponse.json({ analytics })
  }

  return { GET: getHandler }
}

const defaultHandlers = createAnalyticsHandlers()
export const GET = defaultHandlers.GET
