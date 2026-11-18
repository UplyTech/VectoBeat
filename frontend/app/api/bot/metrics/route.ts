import { type NextRequest, NextResponse } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import { getBotMetricHistory, recordBotMetricSnapshot } from "@/lib/db"
import { getApiKeySecret, getApiKeySecrets } from "@/lib/api-keys"
import { apiClient } from "@/lib/api-client"

const AUTH_TOKEN_TYPES = ["status_events", "status_api", "control_panel"]

const parseNumber = (value: unknown, fallback = 0) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

export async function POST(request: NextRequest) {
  try {
    const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: false })
    if (!authorizeRequest(request, secrets, { allowLocalhost: true })) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    }

    let payload: Record<string, unknown>
    try {
      payload = (await request.json()) as Record<string, unknown>
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 })
    }

    const snapshot = {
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
    }

    await recordBotMetricSnapshot(snapshot)

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[VectoBeat] Bot metrics ingest failed:", error)
    return NextResponse.json({ error: "unavailable" }, { status: 500 })
  }
}

export async function GET() {
  const history = await getBotMetricHistory(1)
  const latest = history.at(-1) ?? null

  const trimTrailingSlashes = (url: string) => {
    while (url.endsWith("/")) {
      url = url.slice(0, -1)
    }
    return url
  }

  // Prefer a live status pull so uptimePercent reflects downtime between pushes.
  const defaultStatusUrl =
    process.env.BOT_STATUS_API_URL ||
    (process.env.BOT_API_BASE_URL
      ? `${trimTrailingSlashes(process.env.BOT_API_BASE_URL)}/status`
      : null) ||
    "http://localhost:3051/status"

  let liveSnapshot: any = null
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
    liveSnapshot = await apiClient(defaultStatusUrl, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
  } catch (error) {
    console.error("[VectoBeat] Failed to fetch live bot status for metrics:", error)
  }

  const snapshot = liveSnapshot || latest

  return NextResponse.json({
    snapshot,
    history,
  })
}
