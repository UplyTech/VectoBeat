import { withStatusApiAuth } from "./bot-auth"
import { apiClient } from "./api-client"
import { logError } from "./utils/error-handling"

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

const ENDPOINT_COOLDOWN_MS = 30_000
const FETCH_TIMEOUT_MS = 4_000
const ALLOW_LOCAL_FALLBACKS =
  process.env.ALLOW_LOCAL_STATUS_FALLBACKS === "1" || process.env.NODE_ENV !== "production"

let cachedBotStatus: {
  data: any
  expires: number
} = {
  data: null,
  expires: 0,
}

let preferredEndpoint = BOT_STATUS_API_URL || ""
let lastErrorKey = ""
let lastErrorAt = 0
const endpointCooldowns = new Map<string, number>()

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

const buildStatusCandidates = () => {
  const nowMs = Date.now()
  const baseCandidates = [BOT_STATUS_API_URL || "", preferredEndpoint, ...BOT_STATUS_FALLBACKS]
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

export const parseGuildIds = (payload: unknown): string[] => {
  const normalizeEntry = (value: unknown) => {
    if (typeof value === "string") return value
    if (value && typeof value === "object" && typeof (value as { id?: unknown }).id === "string") {
      return (value as { id: string }).id
    }
    if (value && typeof value === "object" && typeof (value as { guildId?: unknown }).guildId === "string") {
      return (value as { guildId: string }).guildId
    }
    return ""
  }

  if (!payload) return []
  if (Array.isArray(payload)) {
    return payload.map(normalizeEntry).filter(Boolean)
  }

  const maybeObject = typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : null
  if (!maybeObject) return []

  const candidates: unknown[] =
    (Array.isArray((maybeObject as any).knownGuildIds) && (maybeObject as any).knownGuildIds) ||
    (Array.isArray(maybeObject.guildIds) && maybeObject.guildIds) ||
    (Array.isArray((maybeObject as any).guild_ids) && (maybeObject as any).guild_ids) ||
    (Array.isArray(maybeObject.guilds) && maybeObject.guilds) ||
    (Array.isArray((maybeObject as any).servers) && (maybeObject as any).servers) ||
    []

  return candidates.map(normalizeEntry).filter(Boolean)
}

export const getBotStatus = async () => {
  const skipBotStatus =
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.SKIP_REMOTE_METRICS === "1" ||
    process.env.SKIP_BOT_STATUS === "1"
  if (skipBotStatus) {
    return null
  }

  const now = Date.now()
  if (cachedBotStatus.data && cachedBotStatus.expires > now) {
    return cachedBotStatus.data
  }

  const candidates = buildStatusCandidates()
  if (candidates.length === 0) {
    cachedBotStatus.expires = now + 10 * 1000
    return cachedBotStatus.data
  }

  let lastError: unknown = null
  for (const endpoint of candidates) {
    try {
      // Key only in the Authorization header: the bot no longer reads it from the query string.
      const payload = await withStatusApiAuth((authHeaders) =>
        apiClient<any>(endpoint, {
          headers: authHeaders,
          cache: "no-store",
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        }),
      )
      preferredEndpoint = endpoint
      cachedBotStatus = {
        data: payload,
        expires: now + 30 * 1000,
      }
      return payload
    } catch (error: any) {
      if (error?.name === "AbortError") {
        // Drop aborted attempts quietly; we'll fall through to other endpoints.
        lastError = new Error(`Bot status request timed out after ${FETCH_TIMEOUT_MS}ms (${endpoint})`)
      } else {
        lastError = error
      }
      endpointCooldowns.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS)
      continue
    }
  }

  if (lastError) {
    const message = lastError instanceof Error ? lastError.message : String(lastError)
    const dedupeKey = `${message}`
    if (!lastErrorKey || dedupeKey !== lastErrorKey || now - lastErrorAt > 30_000) {
      logError("Bot status API error", lastError)
      lastErrorKey = dedupeKey
      lastErrorAt = now
    }
  }
  cachedBotStatus.expires = now + 10 * 1000
  return cachedBotStatus.data
}

const PRESENCE_KEY = "bot:guilds"
const PRESENCE_SECONDS = 24 * 3600
type PresenceStore = { get: (_key: string) => Promise<string | null>; set: (_key: string, _value: string, _mode: "EX", _seconds: number) => Promise<unknown> }
const presenceStore = async (): Promise<PresenceStore> => {
  // The open connection would keep a test process alive for ever.
  if (process.env.NODE_ENV === "test") throw new Error("no shared store in tests")
  return (await import("./rate-limit")).sharedRedis
}

/**
 * Servers the bot is on, or null while nobody knows. A bot that restarts must not make every server look as if
 * the bot was missing there, so the last answer counts for a day, also after a restart of the website.
 */
export const createPresence = ({ status = getBotStatus, store = presenceStore, now = Date.now }: { status?: () => Promise<unknown>; store?: () => Promise<PresenceStore>; now?: () => number } = {}) => {
  let known: { data: Set<string>; expires: number } | null = null
  return async (): Promise<Set<string> | null> => {
    if (known && known.expires > now()) return known.data
    const answer = await status()
    if (answer) {
      known = { data: new Set(parseGuildIds(answer as Parameters<typeof parseGuildIds>[0])), expires: now() + 30_000 }
      void store().then((redis) => redis.set(PRESENCE_KEY, JSON.stringify([...known!.data]), "EX", PRESENCE_SECONDS)).catch(() => undefined)
    } else if (!known) {
      const last = await store().then((redis) => redis.get(PRESENCE_KEY)).catch(() => null)
      if (last) known = { data: new Set(JSON.parse(last) as string[]), expires: now() + 5_000 }
    }
    return known?.data ?? null
  }
}

export const getKnownBotGuilds = createPresence()
export const getBotGuildPresence = async (): Promise<Set<string>> => (await getKnownBotGuilds()) ?? new Set()

const deriveControlEndpoint = (endpoint: string, path = "/reconcile-routing") => {
  const normalized = normalizeEndpoint(endpoint)
  if (!normalized) return ""

  const trimmed = trimTrailingSlashes(normalized)

  if (trimmed.endsWith("/status")) {
    return `${trimmed.slice(0, -7)}${path}`
  }
  return `${trimmed}${path}`
}

const buildControlCandidates = () => {
  const baseCandidates = [preferredEndpoint, BOT_STATUS_API_URL || "", ...BOT_STATUS_FALLBACKS]
  const hasConfiguredEndpoint = baseCandidates.some(Boolean)
  const localFallbacks = ALLOW_LOCAL_FALLBACKS && !hasConfiguredEndpoint ? DEFAULT_FALLBACKS : []

  return [...baseCandidates, ...localFallbacks]
    .map((endpoint) => normalizeEndpoint(endpoint))
    .filter((endpoint, index, array) => endpoint && array.indexOf(endpoint) === index)
}

const postToBotControl = async (path: string, body: Record<string, any>): Promise<boolean> => {
  const nowMs = Date.now()
  const candidates = buildControlCandidates()
  let lastError: unknown = null
  for (const endpoint of candidates) {
    const target = deriveControlEndpoint(endpoint, path)
    if (!target) {
      continue
    }
    try {
      await withStatusApiAuth((authHeaders) =>
        apiClient<any>(target, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders,
          },
          signal: AbortSignal.timeout(5000),
          body: JSON.stringify(body),
        }),
      )
      preferredEndpoint = endpoint
      // The endpoint answered: it is reachable for status reads again.
      endpointCooldowns.delete(endpoint)
      return true
    } catch (error) {
      lastError = error
      endpointCooldowns.set(endpoint, nowMs + ENDPOINT_COOLDOWN_MS)
      continue
    }
  }
  if (lastError) {
    logError("Bot control request failed", lastError)
  }
  return false
}

export const triggerRoutingRebalance = async (guildId: string): Promise<boolean> =>
  postToBotControl("/reconcile-routing", { guildId })

export const notifySettingsChange = async (guildId: string): Promise<boolean> =>
  postToBotControl("/reconcile-settings", { guildId })

export const sendBotControlAction = async (action: string, payload: Record<string, any> = {}) =>
  postToBotControl(`/control/${action}`, { action, ...payload })

/** One music action for one server. Passes the answer of the bot on, including its error code. */
export const callGuildAction = async (
  guildId: string,
  action: string,
  data: Record<string, unknown>,
): Promise<{ status: number; body: Record<string, unknown> }> => {
  for (const endpoint of buildControlCandidates()) {
    const target = deriveControlEndpoint(endpoint, `/guild/${guildId}/${action}`)
    if (!target) continue
    try {
      const response = await withStatusApiAuth(async (headers) => {
        const answer = await fetch(target, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          signal: AbortSignal.timeout(12_000),
          body: JSON.stringify(data),
        })
        // Lets withStatusApiAuth try the next key.
        if (answer.status === 401) throw Object.assign(new Error("The bot refused the status API key"), { status: 401 })
        return answer
      })
      const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
      // Without JSON something else answered on that port.
      if (body) return { status: response.status, body }
    } catch (error) {
      logError("Guild action could not reach the bot", error)
    }
  }
  return { status: 503, body: { error: "bot_unreachable" } }
}
