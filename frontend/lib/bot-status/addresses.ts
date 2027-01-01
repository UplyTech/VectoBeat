/** Where the bot can be reached. */

const trimTrailingSlashes = (url: string) => {
  let end = url.length
  while (end > 0 && url[end - 1] === "/") {
    end--
  }
  return url.slice(0, end)
}

const BOT_API_BASE_URL = process.env.BOT_API_BASE_URL || ""

const BOT_STATUS_API_URL =
  process.env.BOT_STATUS_API_URL ||
  (BOT_API_BASE_URL ? `${trimTrailingSlashes(BOT_API_BASE_URL)}/status` : "")

const BOT_STATUS_FALLBACKS = (process.env.BOT_STATUS_API_FALLBACK_URLS || "")
  .split(",")
  .map((entry) => entry.trim())
  .filter(Boolean)

const DEFAULT_FALLBACKS = [
  "http://127.0.0.1:3051/status",
  "http://localhost:3051/status",
  "http://127.0.0.1:3061/status",
  "http://localhost:3061/status",
]

export const ENDPOINT_COOLDOWN_MS = 30_000

const ALLOW_LOCAL_FALLBACKS =
  process.env.ALLOW_LOCAL_STATUS_FALLBACKS === "1" || process.env.NODE_ENV !== "production"

/** The address that answered last. It is asked first the next time. */
export const preferred = { endpoint: BOT_STATUS_API_URL || "" }

export const endpointCooldowns = new Map<string, number>()

const normalizeEndpoint = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return ""
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`
  try {
    const parsed = new URL(withScheme)
    return parsed.toString()
  } catch {
    return ""
  }
}

export const buildStatusCandidates = () => {
  const nowMs = Date.now()
  const baseCandidates = [BOT_STATUS_API_URL || "", preferred.endpoint, ...BOT_STATUS_FALLBACKS]
  const hasConfiguredEndpoint = baseCandidates.some(Boolean)
  const localFallbacks = ALLOW_LOCAL_FALLBACKS && !hasConfiguredEndpoint ? DEFAULT_FALLBACKS : []

  return [...baseCandidates, ...localFallbacks]
    .map((endpoint) => normalizeEndpoint(endpoint))
    .filter((endpoint, index, array) => endpoint && array.indexOf(endpoint) === index)
    .filter((endpoint) => {
      const nextRetry = endpointCooldowns.get(endpoint)
      return !nextRetry || nextRetry <= nowMs
    })
}

export const deriveControlEndpoint = (endpoint: string, path = "/reconcile-routing") => {
  const normalized = normalizeEndpoint(endpoint)
  if (!normalized) return ""

  const trimmed = trimTrailingSlashes(normalized)

  if (trimmed.endsWith("/status")) {
    return `${trimmed.slice(0, -7)}${path}`
  }
  return `${trimmed}${path}`
}

export const buildControlCandidates = () => {
  const baseCandidates = [preferred.endpoint, BOT_STATUS_API_URL || "", ...BOT_STATUS_FALLBACKS]
  const hasConfiguredEndpoint = baseCandidates.some(Boolean)
  const localFallbacks = ALLOW_LOCAL_FALLBACKS && !hasConfiguredEndpoint ? DEFAULT_FALLBACKS : []

  return [...baseCandidates, ...localFallbacks]
    .map((endpoint) => normalizeEndpoint(endpoint))
    .filter((endpoint, index, array) => endpoint && array.indexOf(endpoint) === index)
}
