/** Who is signed in, with servers and plans. */
import { personOf } from "./person-of"
import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useState, useEffect, useCallback } from "react"
import type { MembershipTier } from "@/lib/memberships"
import { apiClient } from "@/lib/api-client"
import type { Subscription } from "./subscription"

export const usePanelPerson = ({ router }: { router: import("next/dist/shared/lib/app-router-context.shared-runtime").AppRouterInstance }) => {
  const [user, setUser] = useState<any>(null)
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [adminGuilds, setAdminGuilds] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authToken, setAuthToken] = useState<string | null>(null)
  const [overviewData, setOverviewData] = useState<any>(null)

  /** Until then no plan is named: a wrong "Free" would frighten people who pay. */
  const [plansKnown, setPlansKnown] = useState(false)
  const [serverTiers, setServerTiers] = useState<Record<string, MembershipTier>>({})
  const fetchSubscriptionsForUser = useCallback(async (discordId: string) => {
    try {
      const payload = await apiClient<any>(`/api/subscriptions?userId=${discordId}`, {
        cache: "no-store",
      })
      setSubscriptions(
        (payload?.subscriptions || []).map((sub: any) => ({
          id: sub.id,
          name: sub.name || "Unknown Server",
          tier: sub.tier,
          status: sub.status,
          currentPeriodStart: (sub.currentPeriodStart || sub.current_period_start)?.toString(),
          currentPeriodEnd: (sub.currentPeriodEnd || sub.current_period_end)?.toString(),
          pricePerMonth: Number(sub.pricePerMonth ?? sub.monthly_price ?? 0),
          discordServerId: sub.discordServerId || sub.guild_id,
        })),
      )
      setServerTiers(payload?.serverTiers ?? {})
      setPlansKnown(true)
    } catch (error) {
      console.error("Failed to load subscriptions:", error)
      setSubscriptions([])
    }
  }, [])

  const fetchOverviewData = useCallback(async (discordId: string) => {
    try {
      const payload = await apiClient<any>(`/api/dashboard/overview?discordId=${discordId}&t=${Date.now()}`, {
        cache: "no-store",
      })
      setOverviewData(payload)
    } catch (error) {
      console.error("Failed to load overview data:", error)
      setOverviewData(null)
    }
  }, [])

  const ensureTwoFactor = useCallback(
    (sessionData: any) => {
      // The server decides: requiresTwoFactor is true while this session's challenge is open.
      if (!sessionData.requiresTwoFactor) return true
      router.push(`/two-factor?context=login&username=${encodeURIComponent(sessionData.username || "VectoBeat")}&user_id=${sessionData.id}`)
      return false
    },
    [router],
  )

  useEffect(() => {
    let cancelled = false

    const checkAuth = async () => {
      try {
        // A fresh login brings only user_id; the session is the HttpOnly cookie (R6-3).
        const { userId: userIdFromUrl } = adoptLoginFromUrl()

        const storedToken = localStorage.getItem("discord_token") || undefined
        const storedUserId = localStorage.getItem("discord_user_id") || undefined
        const token = storedToken
        const userId = userIdFromUrl || storedUserId

        const sessionData = await apiClient<any>("/api/verify-session", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: "include",
        })

        if (!ensureTwoFactor(sessionData) || cancelled) {
          return
        }

        if (!sessionData?.authenticated) {
          throw new Error("unauthenticated")
        }
        setAuthToken(token || null)

        const resolvedUserId = sessionData.id || userId
        if (!resolvedUserId) {
          throw new Error("Missing user identifier")
        }

        if (token) {
          localStorage.setItem("discord_token", token)
        }
        localStorage.setItem("discord_user_id", resolvedUserId)

        setIsAuthorized(true)
        setAuthError(null)
        setUser(personOf(sessionData, resolvedUserId))

        const guildsWithAdmin = Array.isArray(sessionData.guilds)
          ? sessionData.guilds.filter((guild: any) => guild.isAdmin)
          : []
        setAdminGuilds(guildsWithAdmin)

        void fetchOverviewData(resolvedUserId)
        // The panel opens with the right plan, not with locks that vanish a moment later.
        await fetchSubscriptionsForUser(resolvedUserId)
      } catch (error) {
        console.error("Auth check failed:", error)
        setAuthToken(null)
        localStorage.removeItem("discord_token")
        localStorage.removeItem("discord_user_id")
        if (!cancelled) {
          setIsAuthorized(false)
          setAuthError("Please sign in with Discord again to open the control panel.")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void checkAuth()

    return () => {
      cancelled = true
    }
  }, [ensureTwoFactor, fetchOverviewData, fetchSubscriptionsForUser])

  return {
    user, authToken, adminGuilds, subscriptions, overviewData, serverTiers,
    plansKnown, loading, isAuthorized, authError, fetchOverviewData,
  }
}
