/** The best plan a person has. */
import { type Dispatch, type SetStateAction, useEffect } from "react"
import { apiClient } from "@/lib/api-client"
import type { SubscriptionSummary } from "./types"
import { getAuthToken } from "./files"

export const usePlanOf = ({ sessionInfo, setHighestSubscription }: {
  sessionInfo: { name: string; email: string | null; discordId: string; } | null
  setHighestSubscription: Dispatch<SetStateAction<string>>
}) => {
  useEffect(() => {
    if (!sessionInfo) return
    let cancelled = false
    const tierOrder = ["free", "starter", "pro", "enterprise"]
    const activeStatuses = new Set(["active", "trialing", "pending"])
    const resolveHighestTier = (subscriptions: SubscriptionSummary[]) => {
      let best = "free"
      for (const sub of subscriptions) {
        const normalizedTier = typeof sub.tier === "string" ? sub.tier.trim().toLowerCase() : "free"
        const statusOk = !sub.status || activeStatuses.has((sub.status || "").trim().toLowerCase())
        if (!statusOk) continue
        const currentIdx = tierOrder.indexOf(best)
        const nextIdx = tierOrder.indexOf(normalizedTier)
        if (nextIdx !== -1 && nextIdx > currentIdx) {
          best = normalizedTier
        }
      }
      return best || "free"
    }

    const fetchSubscriptions = async () => {
      try {
        const headers: Record<string, string> = {}
        const token = getAuthToken()
        if (token) {
          headers.Authorization = `Bearer ${token}`
        }
        const payload = await apiClient<any>(`/api/subscriptions?userId=${sessionInfo.discordId}`, {
          cache: "no-store",
          credentials: "include",
          headers,
        }).catch(() => null)
        const subs: SubscriptionSummary[] = Array.isArray(payload?.subscriptions) ? payload.subscriptions : []
        const best = resolveHighestTier(subs)
        if (!cancelled) {
          setHighestSubscription(best)
        }
      } catch (err) {
        console.error("[Vectobeat] Failed to resolve subscriptions for support desk:", err)
      }
    }

    void fetchSubscriptions()
    return () => {
      cancelled = true
    }
  }, [sessionInfo])
}
