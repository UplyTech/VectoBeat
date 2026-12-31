import { type NextRequest, NextResponse } from "next/server"
import { matchesSecret } from "@/lib/api-auth"
import { getApiKeySecrets } from "@/lib/api-keys"
import { answer } from "@/lib/community/core"
import { fromBot, wanted } from "@/lib/connections/from-bot"

// The bot (connections_service.py) signs with CONTROL_PANEL_API_KEY.
const SECRET_TYPES = ["control_panel", "status_events", "status_api"]

const isBot = async (request: NextRequest) => {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  return Boolean(token) && matchesSecret(token!, await getApiKeySecrets(SECRET_TYPES, { includeEnv: true }))
}
const refused = () => NextResponse.json({ error: "unauthorized" }, { status: 401 })

/** Who wants to hear about songs, evenings and the own turn. */
export async function GET(request: NextRequest) {
  if (!(await isBot(request))) return refused()
  return answer(() => wanted())
}

export async function POST(request: NextRequest) {
  if (!(await isBot(request))) return refused()
  const input = await request.json().catch(() => null)
  return answer(() => fromBot(input))
}
