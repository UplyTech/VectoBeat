import { NextResponse } from "next/server"
import { getPrismaClient } from "@/lib/prisma"
import { bearerTokenFrom, matchesSecret } from "@/lib/api-auth"
import { getApiKeySecrets } from "@/lib/api-keys"


export async function POST(req: Request) {
  try {
    // The bot's control panel key, from the database or the environment.
    // No key configured means nobody gets in ("Bearer undefined" used to).
    const secrets = await getApiKeySecrets(["control_panel"], { includeEnv: true })
    if (!matchesSecret(bearerTokenFrom(req.headers.get("authorization")), secrets)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // The shared client instead of one per route module.
    const prisma = getPrismaClient()
    if (!prisma) {
      return NextResponse.json({ error: "database_unavailable" }, { status: 503 })
    }

    const body = await req.json()
    const { event, payload } = body

    if (!event) {
      return NextResponse.json({ error: "Missing event" }, { status: 400 })
    }

    await prisma.federationBroadcast.create({
      data: {
        event,
        payload: payload || {},
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Broadcast error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
