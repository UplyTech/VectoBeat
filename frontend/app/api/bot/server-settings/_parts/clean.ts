/** All settings of a server, within its plan. */
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import type { MembershipTier } from "@/lib/memberships"
import { optionMap } from "./shared"
import { hasTierAccess, clampQueueLimit, clampSourceAccessLevel, clampPlaybackQuality, clampAnalyticsMode, clampAutomationLevel } from "./plan-limits"
import { cleanValue } from "./option-value"
import { normalizeTokenRecords } from "./tokens"
import { applyDomain } from "./domain"
import { sanitizeUrlInput, sanitizeEmailInput, sanitizeHexColor } from "./inputs"

const AUTOMATION_WINDOW = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/

export const sanitizeSettingsForTier = (
  incoming: ServerFeatureSettings,
  tier: MembershipTier,
): ServerFeatureSettings => {
  const plan = getPlanCapabilities(tier)
  const safe: ServerFeatureSettings = { ...defaultServerFeatureSettings }
  const target = safe as Record<string, any>

  for (const [key, option] of optionMap.entries()) {
    if (!option) continue
    if (!hasTierAccess(tier, option.minTier)) {
      target[key] = defaultServerFeatureSettings[key]
      continue
    }

    target[key] = cleanValue(option, incoming[key], tier, plan)
  }

  // Two older switches follow the settings that replaced them.
  safe.multiSourceStreaming = safe.sourceAccessLevel !== "core"
  safe.collaborativeQueue = safe.addMode === "auto" ? incoming.collaborativeQueue !== false : safe.addMode !== "dj"

  // Additional safeguards that depend on other fields
  safe.queueLimit = clampQueueLimit(Number(safe.queueLimit), tier)
  safe.sourceAccessLevel = clampSourceAccessLevel(
    safe.sourceAccessLevel,
    plan.serverSettings.maxSourceAccessLevel,
  )
  safe.playbackQuality = clampPlaybackQuality(
    safe.playbackQuality,
    plan.serverSettings.maxPlaybackQuality,
  )
  // No switch: whoever pays is answered first (lib/team/tickets.ts).
  safe.priorityCare = tier !== "free"
  safe.analyticsMode = clampAnalyticsMode(safe.analyticsMode, plan.serverSettings.maxAnalyticsMode)
  safe.automationLevel = clampAutomationLevel(
    safe.automationLevel,
    plan.serverSettings.maxAutomationLevel,
  )
  if (!safe.exportWebhooks) {
    safe.webhookEndpoint = ""
    safe.webhookSecret = ""
  }
  if (!plan.serverSettings.allowAutomationWindow) {
    safe.automationWindow = ""
  } else {
    const windowValue = typeof safe.automationWindow === "string" ? safe.automationWindow.trim() : ""
    safe.automationWindow = AUTOMATION_WINDOW.test(windowValue) ? windowValue : ""
  }
  if (!plan.serverSettings.allowedLavalinkRegions.includes(safe.lavalinkRegion)) {
    safe.lavalinkRegion = plan.serverSettings.allowedLavalinkRegions[0] ?? "auto"
  }

  safe.apiTokens = normalizeTokenRecords(incoming)
  safe.apiTokenTtlDays = Number.isInteger(incoming.apiTokenTtlDays) ? Math.min(365, Math.max(0, incoming.apiTokenTtlDays)) : 0
  applyDomain(safe, incoming)
  safe.assetPackUrl = sanitizeUrlInput((incoming as any)?.assetPackUrl)
  safe.mailFromAddress = sanitizeEmailInput((incoming as any)?.mailFromAddress)
  // There used to be a second colour that won over the first. Now there is one.
  const secondColour = sanitizeHexColor((incoming as any)?.embedAccentColor)
  if (secondColour && hasTierAccess(tier, "starter") && safe.brandingAccentColor === defaultServerFeatureSettings.brandingAccentColor) {
    safe.brandingAccentColor = secondColour.toUpperCase()
  }
  safe.embedAccentColor = ""
  safe.embedLogoUrl = sanitizeUrlInput((incoming as any)?.embedLogoUrl)
  safe.embedCtaLabel =
    typeof (incoming as any)?.embedCtaLabel === "string"
      ? (incoming as any).embedCtaLabel.trim().slice(0, 80)
      : ""
  safe.embedCtaUrl = sanitizeUrlInput((incoming as any)?.embedCtaUrl)

  return safe
}
