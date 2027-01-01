/** Asks the bot how it is, at most every few seconds. */
import { getApiKeySecret } from "@/lib/api-keys"
import { apiClient } from "@/lib/api-client"

const trimTrailingSlashes = (url: string) => {
  while (url.endsWith("/")) {
    url = url.slice(0, -1)
  }
  return url
}

export const fetchLiveBotStatus = async (): Promise<Record<string, unknown> | null> => {
  // Prefer a live status pull so uptimePercent reflects downtime between pushes.
  const defaultStatusUrl =
    process.env.BOT_STATUS_API_URL ||
    (process.env.BOT_API_BASE_URL
      ? `${trimTrailingSlashes(process.env.BOT_API_BASE_URL)}/status`
      : null) ||
    "http://localhost:3051/status"

  try {
    // Outbound call to the bot: fall back to the keys from the environment like
    // lib/bot-status.ts does, otherwise setups without stored credentials get 401.
    const statusToken =
      (await getApiKeySecret("status_api")) ||
      (await getApiKeySecret("status_events")) ||
      (await getApiKeySecret("control_panel")) ||
      null
    const headers: Record<string, string> = {}
    if (statusToken) {
      headers.Authorization = `Bearer ${statusToken}`
      headers["x-api-key"] = statusToken
      headers["x-bot-status-api-key"] = statusToken
      headers["x-status-api-key"] = statusToken
    }
    return await apiClient<Record<string, unknown>>(defaultStatusUrl, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
  } catch (error) {
    console.error("[VectoBeat] Failed to fetch live bot status for metrics:", error)
    return null
  }
}

// The endpoint is public, so every hit would otherwise go through to the bot.
export const LIVE_STATUS_CACHE_MS = 8_000

/**
 * Wraps the live status pull: results (including a failed pull) are reused for
 * LIVE_STATUS_CACHE_MS, and concurrent callers share one request in flight.
 */
export const cacheLiveStatus = (
  load: () => Promise<Record<string, unknown> | null>,
  now: () => number = Date.now,
) => {
  let cached: { value: Record<string, unknown> | null; expiresAt: number } | null = null
  let inFlight: Promise<Record<string, unknown> | null> | null = null
  return async () => {
    if (cached && cached.expiresAt > now()) return cached.value
    if (!inFlight) {
      inFlight = load()
        .catch(() => null)
        .then((value) => {
          cached = { value, expiresAt: now() + LIVE_STATUS_CACHE_MS }
          return value
        })
        .finally(() => {
          inFlight = null
        })
    }
    return inFlight
  }
}
