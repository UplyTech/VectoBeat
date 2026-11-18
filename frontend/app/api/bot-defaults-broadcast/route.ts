import { type NextRequest, NextResponse } from "next/server"
import { emitBotControl } from "@/lib/bot-control"
import { authorizeRequest } from "@/lib/api-auth"
import { getApiKeySecrets } from "@/lib/api-keys"

// Called by the panel itself (lib/server-settings-sync.ts), which signs with
// the server_settings key or, failing that, the status_events key. Only those
// two types are accepted, from the database or the environment; no key
// configured means nobody gets in. status_api (STATUS_API_KEY,
// BOT_STATUS_API_KEY) is the bot's status key and is not accepted here.
const AUTH_TOKEN_TYPES = ["server_settings", "status_events"]

export async function POST(request: NextRequest) {
  const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: true })
  // Service keys only: Authorization header, no query or extra headers, no
  // user keys. The body's discordId is trusted for whoever holds one of these
  // keys. Note: with docker-compose both containers read the same .env, so
  // the bot process can see them as well; the bot itself never calls here.
  if (!authorizeRequest(request, secrets, { headerKeys: [], queryKeys: [], allowUserApiKey: false })) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const payload = await request.json().catch(() => null)
  const discordId = typeof payload?.discordId === "string" ? payload.discordId : null
  const settings = payload?.settings
  if (!discordId || !settings || typeof settings !== "object") {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
  }

  const ok = await emitBotControl("/reconcile-defaults", { discordId, settings })
  return NextResponse.json({ ok })
}
