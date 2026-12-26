import { NextResponse, type NextRequest } from "next/server"

import { parseBotJson, readTelemetryEvent } from "@/lib/telemetry-event"
import { deliverTelemetryWebhook } from "@/lib/telemetry-webhooks"
import { bearerTokenFrom, matchesSecret } from "@/lib/api-auth"

// The first configured key, read per request; none configured means no access.
const ingestToken = () =>
  process.env.TELEMETRY_INGEST_TOKEN ||
  process.env.SERVER_SETTINGS_API_KEY ||
  process.env.CONTROL_PANEL_API_KEY ||
  ""

const authorize = (request: NextRequest) => {
  const token = ingestToken()
  if (!token) return false
  const presented = bearerTokenFrom(request.headers.get("authorization")) || (request.headers.get("x-telemetry-token") || "").trim()
  return matchesSecret(presented, [token])
}

export async function POST(request: NextRequest) {
  if (!authorize(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const event = readTelemetryEvent(parseBotJson(await request.text()))
  if (!event) {
    return NextResponse.json({ error: "event_and_guild_required" }, { status: 400 })
  }

  const result = await deliverTelemetryWebhook(event)

  return NextResponse.json({ delivered: result.delivered, reason: result.reason, status: result.status })
}
