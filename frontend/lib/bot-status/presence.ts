/** On which servers the bot is. */
import { withStatusApiAuth } from "../bot-auth"
import { apiClient } from "../api-client"
import { logError } from "../utils/error-handling"
import { buildStatusCandidates, preferred, endpointCooldowns, ENDPOINT_COOLDOWN_MS } from "./addresses"

const FETCH_TIMEOUT_MS = 4_000

let cachedBotStatus: {
  data: any
  expires: number
} = {
  data: null,
  expires: 0,
}

let lastErrorKey = ""
let lastErrorAt = 0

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
      preferred.endpoint = endpoint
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
  return (await import("../rate-limit")).sharedRedis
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
