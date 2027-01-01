/** Compares single limits of a plan. */
import type { MembershipTier } from "../memberships"
import type { PlanCapabilities } from "../plan-capabilities"
import type { ServerFeatureSettings } from "../server-settings"

export type DriftSeverity = "exceeds" | "underutilized"

export type EntitlementDriftFinding = {
  guildId: string
  tier: MembershipTier
  field: string
  severity: DriftSeverity
  expected: string | number | boolean | null
  actual: string | number | boolean | null
  message: string
}

export type EvaluateInput = {
  guildId: string
  tier: MembershipTier
  plan: PlanCapabilities
  settings: ServerFeatureSettings
}

export const SOURCE_LEVEL_ORDER: ServerFeatureSettings["sourceAccessLevel"][] = ["core", "extended", "unlimited"]
export const PLAYBACK_ORDER: ServerFeatureSettings["playbackQuality"][] = ["standard", "hires"]
export const ANALYTICS_ORDER: ServerFeatureSettings["analyticsMode"][] = ["basic", "advanced", "predictive"]
export const AUTOMATION_ORDER: ServerFeatureSettings["automationLevel"][] = ["off", "smart", "full"]

export const compareOrdered = <T extends string>(
  results: EntitlementDriftFinding[],
  params: EvaluateInput,
  field: string,
  label: string,
  actual: T,
  allowed: T,
  order: readonly T[],
) => {
  const actualIndex = order.indexOf(actual)
  const allowedIndex = order.indexOf(allowed)
  if (actualIndex === -1 || allowedIndex === -1 || actualIndex === allowedIndex) {
    return
  }
  const severity: DriftSeverity = actualIndex > allowedIndex ? "exceeds" : "underutilized"
  results.push({
    guildId: params.guildId,
    tier: params.tier,
    field,
    severity,
    expected: allowed,
    actual,
    message:
      severity === "exceeds"
        ? `${label} exceeds entitlement (${actual} > ${allowed})`
        : `${label} below entitlement (${actual} < ${allowed})`,
  })
}

export const compareBoolean = (
  results: EntitlementDriftFinding[],
  params: EvaluateInput,
  field: string,
  label: string,
  planValue: boolean,
  actual: boolean,
) => {
  if (planValue === actual) {
    return
  }
  const severity: DriftSeverity = actual && !planValue ? "exceeds" : "underutilized"
  results.push({
    guildId: params.guildId,
    tier: params.tier,
    field,
    severity,
    expected: planValue,
    actual,
    message:
      severity === "exceeds"
        ? `${label} enabled without entitlement`
        : `${label} disabled even though plan includes it`,
  })
}
