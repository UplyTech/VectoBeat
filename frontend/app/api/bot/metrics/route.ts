import { NextResponse, type NextRequest } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import { verifyRequestForUser } from "@/lib/auth"
import { getBotMetricHistory, getUserRole, recordBotMetricSnapshot } from "@/lib/db"
import { getApiKeySecrets } from "@/lib/api-keys"
import { cacheLiveStatus, fetchLiveBotStatus } from "./_parts/live"

export { LIVE_STATUS_CACHE_MS, cacheLiveStatus } from "./_parts/live"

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

type MetricsRouteDeps = {
  verifyUser?: typeof verifyRequestForUser
  fetchRole?: typeof getUserRole
  fetchHistory?: typeof getBotMetricHistory
  fetchLiveStatus?: () => Promise<Record<string, unknown> | null>
  now?: () => number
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
