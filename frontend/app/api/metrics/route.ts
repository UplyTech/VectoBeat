import { type NextRequest, NextResponse } from "next/server"
import {
  getAllMetrics,
  getAnalyticsOverview,
  getHomeMetrics,
  toPublicAnalytics,
  toPublicCombined,
  toPublicHomeMetrics,
} from "@/lib/metrics"
import { verifyRequestForUser } from "@/lib/auth"
import { getUserRole } from "@/lib/db"

type MetricsRouteDeps = {
  verifyUser?: typeof verifyRequestForUser
  fetchRole?: typeof getUserRole
  loadHome?: typeof getHomeMetrics
  loadAnalytics?: typeof getAnalyticsOverview
  loadAll?: typeof getAllMetrics
}

export const createMetricsHandlers = (deps: MetricsRouteDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const fetchRole = deps.fetchRole ?? getUserRole
  const loadHome = deps.loadHome ?? getHomeMetrics
  const loadAnalytics = deps.loadAnalytics ?? getAnalyticsOverview
  const loadAll = deps.loadAll ?? getAllMetrics

  // Same admin check as /api/bot/metrics and the /api/admin routes.
  const isAdminRequest = async (request: NextRequest) => {
    const discordId = request.nextUrl.searchParams.get("discordId")
    if (!discordId) return false
    const auth = await verifyUser(request, discordId)
    if (!auth.valid) return false
    const role = await fetchRole(discordId)
    return role === "admin" || role === "operator"
  }

  const GET = async (request: NextRequest) => {
    const scope = request.nextUrl.searchParams.get("scope")
    const isAdmin = await isAdminRequest(request).catch(() => false)

    if (scope === "home") {
      const home = await loadHome()
      return NextResponse.json(isAdmin ? home : toPublicHomeMetrics(home))
    }

    if (scope === "analytics") {
      const analytics = await loadAnalytics()
      return NextResponse.json(isAdmin ? analytics : toPublicAnalytics(analytics))
    }

    const combined = await loadAll()
    return NextResponse.json(isAdmin ? combined : toPublicCombined(combined))
  }

  return { GET }
}

const defaultHandlers = createMetricsHandlers()

export const GET = defaultHandlers.GET
