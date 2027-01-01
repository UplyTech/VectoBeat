import {
  compareBoolean,
  compareOrdered,
  SOURCE_LEVEL_ORDER,
  PLAYBACK_ORDER,
  ANALYTICS_ORDER,
  AUTOMATION_ORDER,
  type EvaluateInput,
  type EntitlementDriftFinding,
} from "./entitlement-drift/compare"

export type { DriftSeverity, EntitlementDriftFinding } from "./entitlement-drift/compare"

export const evaluateEntitlementDrift = (params: EvaluateInput): EntitlementDriftFinding[] => {
  const { plan, settings } = params
  const findings: EntitlementDriftFinding[] = []

  compareBoolean(findings, params, "queue_sync", "Queue sync", plan.serverSettings.playlistSync, settings.playlistSync)
  compareBoolean(
    findings,
    params,
    "multi_source_streaming",
    "Multi-source streaming",
    plan.serverSettings.multiSourceStreaming,
    settings.multiSourceStreaming,
  )
  compareBoolean(
    findings,
    params,
    "ai_recommendations",
    "AI recommendations",
    plan.serverSettings.aiRecommendations,
    settings.aiRecommendations,
  )
  compareBoolean(
    findings,
    params,
    "analytics_exports",
    "Analytics exports",
    plan.serverSettings.exportWebhooks,
    settings.exportWebhooks,
  )

  compareOrdered(
    findings,
    params,
    "source_access",
    "Source access level",
    settings.sourceAccessLevel,
    plan.serverSettings.maxSourceAccessLevel,
    SOURCE_LEVEL_ORDER,
  )
  compareOrdered(
    findings,
    params,
    "playback_quality",
    "Playback quality",
    settings.playbackQuality,
    plan.serverSettings.maxPlaybackQuality,
    PLAYBACK_ORDER,
  )
  compareOrdered(
    findings,
    params,
    "analytics_mode",
    "Analytics depth",
    settings.analyticsMode,
    plan.serverSettings.maxAnalyticsMode,
    ANALYTICS_ORDER,
  )
  compareOrdered(
    findings,
    params,
    "automation_level",
    "Automation level",
    settings.automationLevel,
    plan.serverSettings.maxAutomationLevel,
    AUTOMATION_ORDER,
  )

  if (typeof plan.limits.queue === "number" && settings.queueLimit > plan.limits.queue) {
    findings.push({
      guildId: params.guildId,
      tier: params.tier,
      field: "queue_limit",
      severity: "exceeds",
      expected: plan.limits.queue,
      actual: settings.queueLimit,
      message: `Queue limit exceeds entitlement (${settings.queueLimit} > ${plan.limits.queue})`,
    })
  }

  const tokenCount = Array.isArray(settings.apiTokens) ? settings.apiTokens.length : 0
  if (!plan.features.apiTokens && tokenCount > 0) {
    findings.push({
      guildId: params.guildId,
      tier: params.tier,
      field: "api_tokens",
      severity: "exceeds",
      expected: 0,
      actual: tokenCount,
      message: "API tokens exist without an entitlement",
    })
  } else if (plan.features.apiTokens && tokenCount === 0) {
    findings.push({
      guildId: params.guildId,
      tier: params.tier,
      field: "api_tokens",
      severity: "underutilized",
      expected: ">=1",
      actual: 0,
      message: "Plan allows API tokens but none are provisioned",
    })
  }

  return findings
}
