import { type NextRequest, NextResponse } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import { verifyRequestForUser } from "@/lib/auth"
import { getBotMetricHistory, getUserRole, recordBotMetricSnapshot } from "@/lib/db"
import { getApiKeySecret, getApiKeySecrets } from "@/lib/api-keys"
import { apiClient } from "@/lib/api-client"

const AUTH_TOKEN_TYPES = ["status_events", "status_api", "control_panel"]

const parseNumber = (value: unknown, fallback = 0) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

// The numeric fields a stored bot metric snapshot carries. Anonymous callers only
// ever see these; guild ids, names, member counts, icons and player state stay
// behind the admin check.
const toNumericSnapshot = (payload: Record<string, unknown>) => ({
  guildCount: parseNumber(payload.guildCount),
  activeListeners: parseNumber(payload.activePlayers ?? payload.listeners),
  totalStreams: parseNumber(payload.totalStreams ?? payload.streams ?? payload.streamCount),
  uptimePercent: parseNumber(payload.uptimePercent ?? payload.uptime ?? payload.uptimeSeconds),
  avgResponseMs: parseNumber(payload.latency ?? payload.latencyMs ?? payload.averageLatency),
  voiceConnections: parseNumber(payload.voiceConnections ?? payload.activeVoice ?? payload.connectedVoiceChannels),
  incidents24h: parseNumber(payload.incidents24h ?? payload.incidents),
  commands24h: parseNumber(payload.commands24h ?? payload.commandCount24h ?? payload.commands),
  shardsOnline: parseNumber(payload.shardsOnline),
  shardsTotal: parseNumber(payload.shardsTotal ?? payload.shardCount),
})

export async function POST(request: NextRequest) {
  try {
    const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: true })
    if (!authorizeRequest(request, secrets, { allowLocalhost: true })) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    }

    let payload: Record<string, unknown>
    try {
      payload = (await request.json()) as Record<string, unknown>
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 })
    }

    const snapshot = toNumericSnapshot(payload)

    await recordBotMetricSnapshot(snapshot)

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[VectoBeat] Bot metrics ingest failed:", error)
    return NextResponse.json({ error: "unavailable" }, { status: 500 })
  }
}

const trimTrailingSlashes = (url: string) => {
  while (url.endsWith("/")) {
    url = url.slice(0, -1)
  }
  return url
}

const fetchLiveBotStatus = async (): Promise<Record<string, unknown> | null> => {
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

type MetricsRouteDeps = {
  verifyUser?: typeof verifyRequestForUser
  fetchRole?: typeof getUserRole
  fetchHistory?: typeof getBotMetricHistory
  fetchLiveStatus?: () => Promise<Record<string, unknown> | null>
  now?: () => number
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

export const createBotMetricsHandlers = (deps: MetricsRouteDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const fetchRole = deps.fetchRole ?? getUserRole
  const fetchHistory = deps.fetchHistory ?? getBotMetricHistory
  const fetchLiveStatus = cacheLiveStatus(deps.fetchLiveStatus ?? fetchLiveBotStatus, deps.now)

  // Same check as the other admin endpoints (logs, runtime): a valid session for
  // the given discordId plus the admin or operator role.
  const isAdminRequest = async (request: NextRequest) => {
    const discordId = request.nextUrl.searchParams.get("discordId")
    if (!discordId) return false
    const auth = await verifyUser(request, discordId)
    if (!auth.valid) return false
    const role = await fetchRole(discordId)
    return role === "admin" || role === "operator"
  }

  const GET = async (request: NextRequest) => {
    const [history, liveSnapshot, isAdmin] = await Promise.all([
      fetchHistory(1),
      fetchLiveStatus(),
      isAdminRequest(request).catch(() => false),
    ])
    const latest = history.at(-1) ?? null

    if (isAdmin) {
      return NextResponse.json({
        snapshot: liveSnapshot || latest,
        history,
      })
    }

    const publicSnapshot = liveSnapshot
      ? { recordedAt: new Date().toISOString(), ...toNumericSnapshot(liveSnapshot) }
      : latest

    return NextResponse.json({
      snapshot: publicSnapshot,
      history,
    })
  }

  return { GET }
}

const defaultHandlers = createBotMetricsHandlers()

export const GET = defaultHandlers.GET
