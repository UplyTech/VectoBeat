/** Which plan runs, and what it brings. */
import { Prisma } from "@prisma/client"
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "../server-settings"
import { getPlanCapabilities } from "../plan-capabilities"
import type { MembershipTier } from "../memberships"

export const ACTIVE_SUBSCRIPTION_STATUSES = ["active", "trialing", "pending"] as const

/**
 * A payment that did not work does not end a plan at once: Stripe tries again for two weeks, and the terms
 * (§ 15) allow blocking only 14 days after a reminder. Counted from the last thing Stripe has told us.
 */
const RUNNING = new Set<string>([...ACTIVE_SUBSCRIPTION_STATUSES, "past_due"])

/** Whether somebody pays for this server, also while a payment is late. */
export const isRunningStatus = (status: string) => RUNNING.has(status)

export const PAYMENT_GRACE_DAYS = 28

export const runningPlan = (now = new Date()): Prisma.SubscriptionWhereInput => ({
  OR: [{ status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] } }, { status: "past_due", updatedAt: { gt: new Date(now.getTime() - PAYMENT_GRACE_DAYS * 86_400_000) } }],
})

export const provisionDefaultsForTier = (
  existing: ServerFeatureSettings | null,
  tier: MembershipTier,
): ServerFeatureSettings => {
  const current = existing ? { ...existing } : { ...defaultServerFeatureSettings }
  const plan = getPlanCapabilities(tier)
  current.multiSourceStreaming = plan.serverSettings.multiSourceStreaming
  current.sourceAccessLevel = plan.serverSettings.maxSourceAccessLevel
  const cap = plan.limits.queue
  const desiredQueueLimit = cap !== null ? cap : 50_000
  current.queueLimit = Math.max(current.queueLimit, desiredQueueLimit)
  current.playlistSync = plan.serverSettings.playlistSync
  current.playbackQuality = plan.serverSettings.maxPlaybackQuality
  current.aiRecommendations = plan.serverSettings.aiRecommendations
  current.exportWebhooks = plan.serverSettings.exportWebhooks
  current.automationLevel = plan.serverSettings.maxAutomationLevel
  return current
}
