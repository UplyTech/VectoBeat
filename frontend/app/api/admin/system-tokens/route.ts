import { randomBytes } from "crypto"
import { NextRequest, NextResponse } from "next/server"
import { getApiCredentialsByType, rotateApiCredential } from "@/lib/db"
import { invalidateApiKeyCache, normalizeApiKeyType } from "@/lib/api-keys"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"
import { KEY_DEFINITIONS, maskValue } from "./_parts/keys"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "keys", "see", discordId)
  if (!guard.ok) return guard.response

  const credentialTypes = KEY_DEFINITIONS.map((definition) => normalizeApiKeyType(definition.id))
  const credentials = await getApiCredentialsByType(credentialTypes)

  const keys = KEY_DEFINITIONS.map((definition) => {
    const normalizedType = normalizeApiKeyType(definition.id)
    const credential = credentials.find((entry) => entry.type === normalizedType && entry.status === "active")
    const value = credential?.value ?? null
    return {
      id: definition.id,
      label: definition.label,
      envVar: definition.envVars[0],
      envVars: definition.envVars,
      description: definition.description,
      category: definition.category,
      required: Boolean(definition.required),
      configured: Boolean(value),
      lastFour: value ? value.slice(-4) : null,
      preview: maskValue(value),
    }
  })

  const endpoints = {
    statusApi: process.env.BOT_STATUS_API_URL || null,
    statusFallbacks: (process.env.BOT_STATUS_API_FALLBACK_URLS || "")
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean),
    queueSync: process.env.QUEUE_SYNC_ENDPOINT || null,
    serverSettings: process.env.SERVER_SETTINGS_API_URL || null,
    telemetry: process.env.TELEMETRY_API_URL || null,
  }

  return NextResponse.json({
    keys,
    endpoints,
    generatedAt: new Date().toISOString(),
  })
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const discordId = typeof body?.discordId === "string" ? body.discordId : null
  const service = typeof body?.service === "string" ? body.service : null

  if (!discordId || !service) {
    return NextResponse.json({ error: "discordId and service are required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "keys", "change", discordId)
  if (!guard.ok) return guard.response
  await auditTeam(guard, "keys", "new_service_key", service)

  const definition = KEY_DEFINITIONS.find((entry) => entry.id === service)
  if (!definition) {
    return NextResponse.json({ error: "Unknown service" }, { status: 400 })
  }

  const token = typeof body?.value === "string" && body.value.trim() ? body.value.trim() : `vb_${randomBytes(24).toString("hex")}`
  const record = await rotateApiCredential({
    type: normalizeApiKeyType(definition.id),
    value: token,
    label: definition.label,
    createdBy: discordId,
    metadata: { envVar: definition.envVars[0], service: definition.id },
  })
  invalidateApiKeyCache([definition.id])

  return NextResponse.json({
    key: token,
    envVar: definition.envVars[0],
    service: definition.id,
    message: record ? "API key rotated and stored in the database." : "Key generated.",
  })
}
