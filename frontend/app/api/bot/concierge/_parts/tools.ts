/** What the handlers need. Tests hand in their own. */
import { getConciergeUsage, recordConciergeRequest, resolveConciergeRequest, getGuildSubscriptionTier } from "@/lib/db"

export const SECRET_TYPES = ["concierge_api_secret", "server_settings", "status_api", "automation_log_secret", "control_panel"]

export const sanitize = (value: unknown, max = 255) => {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  return trimmed.slice(0, max)
}

export type RouteDeps = {
  secret?: string
  fetchUsage?: typeof getConciergeUsage
  saveRequest?: typeof recordConciergeRequest
  markResolved?: typeof resolveConciergeRequest
  fetchTier?: typeof getGuildSubscriptionTier
}

export type Tools = Omit<Required<RouteDeps>, "secret"> & { resolveSecrets: () => Promise<string[]> }
