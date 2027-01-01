import { NextResponse, type NextRequest } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import { getGuildSubscriptionTier, getServerSettings, updateServerSettings } from "@/lib/db"
import { SERVER_FEATURE_GROUPS, defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"
import { notifySettingsChange } from "@/lib/bot-status"
import { emitServerSettingsUpdate } from "@/lib/server-settings-sync"
import { getApiKeySecrets } from "@/lib/api-keys"
import { isAlwaysOn } from "@/lib/support/always-on"
import { optionMap } from "./_parts/shared"
import { buildResponse, hashSettings } from "./_parts/answer"
import { sanitizeSettingsForTier } from "./_parts/clean"

export { sanitizeSettingsForTier } from "./_parts/clean"

const AUTH_TOKEN_TYPES = ["control_panel", "server_settings", "status_events", "status_api"]

const BOT_ACTOR_ID =
  process.env.SERVER_SETTINGS_BOT_ACTOR_ID ||
  process.env.DISCORD_CLIENT_ID ||
  "vectobeat-bot"

const isAuthorized = async (request: NextRequest) => {
  const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: true })
  return authorizeRequest(request, secrets, {
    allowLocalhost: true,
    headerKeys: ["authorization", "x-api-key", "x-server-settings-key", "x-status-key", "x-analytics-key"],
  })
}

SERVER_FEATURE_GROUPS.forEach((group) => {
  group.options.forEach((option) => optionMap.set(option.key, option))
})

/** The team can let a free server have the bot around the clock until plans are sold. `aroundTheClock` tells the bot. */
const withAlwaysOn = async (guildId: string, settings: ServerFeatureSettings): Promise<ServerFeatureSettings> =>
  (await isAlwaysOn(guildId).catch(() => false)) ? Object.assign({}, settings, { stayConnected: true, aroundTheClock: true }) : settings

export async function GET(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const guildId = request.nextUrl.searchParams.get("guildId")
  if (!guildId) {
    // Gracefully serve defaults for health checks or mis-routed requests instead of 400 spam.
    return NextResponse.json(buildResponse("unknown", "free", defaultServerFeatureSettings))
  }

  try {
    const [rawSettings, tier] = await Promise.all([
      getServerSettings(guildId),
      getGuildSubscriptionTier(guildId),
    ])
    const settings = await withAlwaysOn(guildId, sanitizeSettingsForTier(rawSettings, tier))
    return NextResponse.json(buildResponse(guildId, tier, settings))
  } catch (error) {
    console.error("[VectoBeat] Failed to resolve bot server settings:", error)
    return NextResponse.json({ error: "unable_to_resolve_settings" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  let body: any
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }

  const guildId = typeof body?.guildId === "string" ? body.guildId.trim() : ""
  if (!guildId) {
    return NextResponse.json({ error: "guildId is required" }, { status: 400 })
  }

  const isUpdateRequest = body && typeof body === "object" && "settings" in body
  if (isUpdateRequest) {
    const partial = body.settings ?? {}
    try {
      const [currentSettings, tier] = await Promise.all([
        getServerSettings(guildId),
        getGuildSubscriptionTier(guildId),
      ])
      const merged = { ...currentSettings, ...(partial as Partial<ServerFeatureSettings>) }
      const sanitized = sanitizeSettingsForTier(merged, tier)
      await updateServerSettings(guildId, BOT_ACTOR_ID, sanitized)
      emitServerSettingsUpdate(guildId, sanitized, tier).catch((error) =>
        console.error("[VectoBeat] Failed to emit settings update for guild:", error),
      )
      notifySettingsChange(guildId).catch((error) =>
        console.error("[VectoBeat] Failed to notify bot of settings change:", error),
      )
      return NextResponse.json(buildResponse(guildId, tier, sanitized))
    } catch (error) {
      console.error("[VectoBeat] Failed to persist server settings via bot bridge:", error)
      return NextResponse.json({ error: "unable_to_update_settings" }, { status: 500 })
    }
  }

  try {
    const [rawSettings, tier] = await Promise.all([
      getServerSettings(guildId),
      getGuildSubscriptionTier(guildId),
    ])
    const settings = await withAlwaysOn(guildId, sanitizeSettingsForTier(rawSettings, tier))
    const signature = hashSettings(settings)
    const provided = typeof body?.signature === "string" ? body.signature : null
    return NextResponse.json({
      guildId,
      tier,
      signature,
      matches: provided ? provided === signature : false,
    })
  } catch (error) {
    console.error("[VectoBeat] Failed to verify server settings via bot bridge:", error)
    return NextResponse.json({ error: "unable_to_verify_settings" }, { status: 500 })
  }
}
