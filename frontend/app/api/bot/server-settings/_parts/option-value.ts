/** One value in the form its option allows. */
import { defaultServerFeatureSettings, OLD_STANDARD_COLOUR } from "@/lib/server-settings"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import type { MembershipTier } from "@/lib/memberships"
import { optionMap } from "./shared"
import { applyPlanBooleanOverride, hasTierAccess, clampQueueLimit } from "./plan-limits"
import { sanitizeUrlInput, HEX_COLOR } from "./inputs"

type Option = NonNullable<ReturnType<(typeof optionMap)["get"]>>

/** Brings one value into the form its option allows. */
export const cleanValue = (option: Option, value: unknown, tier: MembershipTier, plan: ReturnType<typeof getPlanCapabilities>): unknown => {
  const key = option.key
  switch (option.type) {
    case "boolean": {
      return applyPlanBooleanOverride(key, plan, value)
    }
    case "select": {
      const choices =
        option.choices?.filter((choice) => hasTierAccess(tier, choice.minTier)) ?? []
      const defaultChoice = choices.find(
        (choice) => choice.value === defaultServerFeatureSettings[key],
      )
      const highestChoice = choices[choices.length - 1]
      const isKnownChoice =
        typeof value === "string" &&
        (option.choices?.some((choice) => choice.value === value) ?? false)
      const selected =
        typeof value === "string" && choices.some((choice) => choice.value === value)
          ? value
          : isKnownChoice
            ? highestChoice?.value ?? (defaultServerFeatureSettings[key] as string)
            : (defaultChoice ?? highestChoice)?.value ?? (defaultServerFeatureSettings[key] as string)
      return selected
    }
    case "range": {
      const raw = typeof value === "number" ? value : Number(value)
      const minValue =
        typeof option.min === "number" ? option.min : Number(defaultServerFeatureSettings[key])
      const maxValue =
        typeof option.max === "number" ? option.max : Number(defaultServerFeatureSettings[key])
      let next = Number.isFinite(raw) ? raw : defaultServerFeatureSettings[key]
      next = Math.max(minValue, Math.min(maxValue, Number(next)))
      if (option.key === "queueLimit") {
        next = clampQueueLimit(next, tier)
      }
      return next
    }
    case "multiselect": {
      const allowed = new Set((option.options ?? []).map((entry) => entry.value))
      const values = Array.isArray(value)
        ? value
            .map((entry) => (typeof entry === "string" ? entry : null))
            .filter((entry): entry is string => Boolean(entry && allowed.has(entry)))
        : []
      return values
    }
    case "text": {
      const maxLength = option.maxLength ?? 32
      const fallback = (defaultServerFeatureSettings[key] as string) || option.placeholder || ""
      if (option.key === "webhookEndpoint") {
        const normalized = sanitizeUrlInput(value)
        return normalized ? normalized.slice(0, maxLength) : ""
      } else if (option.key === "webhookSecret") {
        const normalized = typeof value === "string" ? value.trim().slice(0, maxLength) : ""
        return normalized
      } else {
        const normalized =
          typeof value === "string" ? value.trim().slice(0, maxLength) : fallback.slice(0, maxLength)
        return normalized || fallback
      }
    }
    case "color": {
      const fallback = defaultServerFeatureSettings[key] as string
      const normalized = typeof value === "string" && HEX_COLOR.test(value) && value.toUpperCase() !== OLD_STANDARD_COLOUR ? value.toUpperCase() : fallback
      return normalized
    }
    default:
      return defaultServerFeatureSettings[key]
  }
}
