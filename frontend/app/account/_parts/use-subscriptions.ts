/** Plans of the account. */
import { useState, useCallback } from "react"
import { logError } from "@/lib/utils/error-handling"
import type { AccountSubscription } from "./types"

export const useSubscriptions = ({ formData }: { formData: { email: string; username: string; phone: string; discordId: string; } }) => {
  const [subscriptions, setSubscriptions] = useState<AccountSubscription[]>([])
  const [subscriptionsLoading, setSubscriptionsLoading] = useState(true)
  const [subscriptionsError, setSubscriptionsError] = useState<string | null>(null)
  const [renewingSubscriptionId, setRenewingSubscriptionId] = useState<string | null>(null)
  const handleSubscriptionPayment = useCallback(
    async (subscription: AccountSubscription) => {
      if (!formData.discordId) return
      setRenewingSubscriptionId(subscription.id)
      setSubscriptionsError(null)
      try {
        const response = await fetch("/api/billing/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordId: formData.discordId }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}))
          throw new Error(payload.error || "Unable to open billing portal.")
        }
        const data = await response.json()
        if (!data?.url) {
          throw new Error("Billing portal unavailable.")
        }
        window.location.href = data.url
      } catch (error) {
        logError("Failed to open billing portal", error)
        setSubscriptionsError(error instanceof Error ? error.message : "Unable to open billing portal.")
      } finally {
        setRenewingSubscriptionId(null)
      }
    },
    [formData.discordId],
  )

  const fetchSubscriptions = useCallback(async (discordId: string) => {
    setSubscriptionsLoading(true)
    setSubscriptionsError(null)
    try {
      const response = await fetch(`/api/subscriptions?userId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load subscriptions")
      }
      const payload = await response.json()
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
          stripeCustomerId: sub.stripeCustomerId ?? sub.stripe_customer_id ?? null,
        })),
      )
    } catch (error) {
      logError("Failed to load subscriptions", error)
      setSubscriptions([])
      setSubscriptionsError("Unable to load subscriptions right now.")
    } finally {
      setSubscriptionsLoading(false)
    }
  }, [])

  return {
    fetchSubscriptions, subscriptions, handleSubscriptionPayment, renewingSubscriptionId,
    subscriptionsError, subscriptionsLoading,
  }
}
