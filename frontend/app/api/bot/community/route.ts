import { type NextRequest, NextResponse } from "next/server"
import { matchesSecret } from "@/lib/api-auth"
import { getApiKeySecrets } from "@/lib/api-keys"
import { answer } from "@/lib/community/core"
import { fromBot } from "@/lib/community/discord-bridge"

// The bot (community_service.py) signs with CONTROL_PANEL_API_KEY.
const SECRET_TYPES = ["control_panel", "status_events", "status_api"]

export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token || !matchesSecret(token, await getApiKeySecrets(SECRET_TYPES, { includeEnv: true }))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  const input = await request.json().catch(() => null)
  return answer(() => fromBot(input ?? {}))
}
