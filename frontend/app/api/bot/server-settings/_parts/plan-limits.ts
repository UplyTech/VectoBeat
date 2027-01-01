/** What the plan of a server allows. */
import { TIER_SEQUENCE, defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import type { MembershipTier } from "@/lib/memberships"

const tierIndex = (tier: MembershipTier | undefined | null) => {
  const index = tier ? TIER_SEQUENCE.indexOf(tier) : -1
  return index >= 0 ? index : 0
}

export const hasTierAccess = (current: MembershipTier, minimum?: MembershipTier) => {
  if (!minimum) return true
  return tierIndex(current) >= tierIndex(minimum)
}

export const clampQueueLimit = (value: number, tier: MembershipTier) => {
  const plan = getPlanCapabilities(tier)
  const cap = plan.limits.queue
  if (!Number.isFinite(value)) {
    if (cap !== null && Number.isFinite(cap)) {
      return Math.min(cap, defaultServerFeatureSettings.queueLimit)
    }
    return defaultServerFeatureSettings.queueLimit
  }
  const safeValue = Math.max(50, Math.floor(value))
  return cap !== null ? Math.min(cap, safeValue) : safeValue
}

const SOURCE_ORDER: ServerFeatureSettings["sourceAccessLevel"][] = ["core", "extended", "unlimited"]
const PLAYBACK_ORDER: ServerFeatureSettings["playbackQuality"][] = ["standard", "hires"]
const ANALYTICS_ORDER: ServerFeatureSettings["analyticsMode"][] = ["basic", "advanced", "predictive"]
const AUTOMATION_ORDER: ServerFeatureSettings["automationLevel"][] = ["off", "smart", "full"]

const clampByOrder = <T extends string>(value: T, maxAllowed: T, order: readonly T[]): T => {
  const valueIndex = order.indexOf(value)
  const allowedIndex = order.indexOf(maxAllowed)
  if (valueIndex === -1 || allowedIndex === -1) {
    return maxAllowed
  }
  return valueIndex <= allowedIndex ? value : maxAllowed
}

export const clampSourceAccessLevel = (
  value: ServerFeatureSettings["sourceAccessLevel"],
  allowed: ServerFeatureSettings["sourceAccessLevel"],
) => clampByOrder(value, allowed, SOURCE_ORDER)

export const clampPlaybackQuality = (
  value: ServerFeatureSettings["playbackQuality"],
  allowed: ServerFeatureSettings["playbackQuality"],
) => clampByOrder(value, allowed, PLAYBACK_ORDER)

export const clampAnalyticsMode = (
  value: ServerFeatureSettings["analyticsMode"],
  allowed: ServerFeatureSettings["analyticsMode"],
) => clampByOrder(value, allowed, ANALYTICS_ORDER)

export const clampAutomationLevel = (
  value: ServerFeatureSettings["automationLevel"],
  allowed: ServerFeatureSettings["automationLevel"],
) => clampByOrder(value, allowed, AUTOMATION_ORDER)

export const applyPlanBooleanOverride = (
  key: keyof ServerFeatureSettings,
  plan: ReturnType<typeof getPlanCapabilities>,
  incoming: unknown,
) => {
  const incomingValue = Boolean(incoming)
  switch (key) {
    case "multiSourceStreaming":
      return plan.serverSettings.multiSourceStreaming ? incomingValue : false
    case "playlistSync":
      return plan.serverSettings.playlistSync ? incomingValue : false
    case "aiRecommendations":
      return plan.serverSettings.aiRecommendations ? incomingValue : false
    case "exportWebhooks":
      return plan.serverSettings.exportWebhooks ? incomingValue : false
    default:
      return incomingValue
  }
}
