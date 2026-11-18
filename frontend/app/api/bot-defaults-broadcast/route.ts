import { type NextRequest, NextResponse } from "next/server"
import { emitBotControl } from "@/lib/bot-control"
import { authorizeRequest } from "@/lib/api-auth"
import { getApiKeySecrets } from "@/lib/api-keys"

// Called by the panel itself (lib/server-settings-sync.ts) with the
// server_settings or status_events key. Same keys as before, now from the
// database and the environment; no key configured means nobody gets in.
const AUTH_TOKEN_TYPES = ["server_settings", "status_events", "status_api"]

export async function POST(request: NextRequest) {
  const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: true })
  // Service keys only: Authorization header, no query or extra headers, no
  // user keys. The body's discordId is trusted because only the panel itself
  // holds these keys.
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
