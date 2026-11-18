import { NextResponse } from "next/server"
import { getPrismaClient } from "@/lib/prisma"
import { bearerTokenFrom, matchesSecret } from "@/lib/api-auth"
import { getApiKeySecrets } from "@/lib/api-keys"


export async function GET(req: Request) {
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

    // For simplicity, return broadcasts from the last 60 seconds
    const broadcasts = await prisma.federationBroadcast.findMany({
      where: {
        createdAt: {
          gt: new Date(Date.now() - 60 * 1000),
        },
      },
      orderBy: {
        createdAt: "asc",
      },
      take: 100,
    })

    return NextResponse.json(broadcasts)
  } catch (error) {
    console.error("Inbox error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
