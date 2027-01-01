/** The answer for the bot. */
import { createHash } from "crypto"
import type { ServerFeatureSettings } from "@/lib/server-settings"
import type { MembershipTier } from "@/lib/memberships"

const stableStringify = (value: unknown): string => {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableStringify(entry)).join(",")}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entry]) => `"${key}":${stableStringify(entry)}`)
  return `{${entries.join(",")}}`
}

/** Only says whether something has changed, it protects nothing. */
export const hashSettings = (value: ServerFeatureSettings) =>
  // codeql[js/insufficient-password-hash]
  createHash("sha256").update(stableStringify(value)).digest("hex")

export const buildResponse = (guildId: string, tier: MembershipTier, settings: ServerFeatureSettings) => ({
  guildId,
  tier,
  settings,
  signature: hashSettings(settings),
})
