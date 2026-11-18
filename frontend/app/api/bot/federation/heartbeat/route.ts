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
    const { instanceId, region, status, meta } = body

    if (!instanceId) {
      return NextResponse.json({ error: "Missing instanceId" }, { status: 400 })
    }

    await prisma.federationPeer.upsert({
      where: { instanceId },
      update: {
        region,
        status,
        lastSeen: new Date(),
        meta: meta || {},
      },
      create: {
        instanceId,
        region: region || "unknown",
        status: status || "online",
        lastSeen: new Date(),
        meta: meta || {},
      },
    })

    // Sync to BotInstance for Admin Panel
    await prisma.botInstance.upsert({
      where: { instanceId },
      update: {
        region: region || "unknown",
        status: status || "online",
        lastHeartbeat: new Date(),
        meta: meta || {},
      },
      create: {
        instanceId,
        region: region || "unknown",
        status: status || "online",
        lastHeartbeat: new Date(),
        meta: meta || {},
      },
    })

    // Return list of active peers (seen in last 5 minutes)
    const activePeers = await prisma.federationPeer.findMany({
      where: {
        lastSeen: {
          gt: new Date(Date.now() - 5 * 60 * 1000),
        },
        instanceId: {
          not: instanceId, // Exclude self
        },
      },
      select: {
        instanceId: true,
        region: true,
        status: true,
        lastSeen: true,
      },
    })

    return NextResponse.json({ success: true, peers: activePeers })
  } catch (error) {
    console.error("Heartbeat error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
