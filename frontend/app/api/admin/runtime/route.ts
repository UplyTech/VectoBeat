import { NextRequest, NextResponse } from "next/server"
import { currentStanding } from "@/lib/license/current"
import { requireTeam } from "@/lib/route-guards"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "system", "see", discordId)
  if (!guard.ok) return guard.response

  return NextResponse.json({
    licence: currentStanding(),
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    pid: typeof process.pid === "number" ? process.pid : null,
    uptimeSeconds: typeof process.uptime === "function" ? Math.round(process.uptime()) : null,
    region: process.env.VERCEL_REGION || process.env.AWS_REGION || process.env.FLY_REGION || null,
  })
}
