import { type NextRequest, NextResponse } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { claimedDiscordId } from "@/lib/route-guards"
import { isSameOriginRequest } from "@/lib/same-origin"
import { decideAccess, stateOfAccess } from "@/lib/support/access"

/** Who of our team may look into this server, and who has. Only for people who run it. */
export async function GET(request: NextRequest) {
  const guildId = request.nextUrl.searchParams.get("guildId") ?? ""
  const access = await verifyControlPanelGuildAccess(request, claimedDiscordId(request), guildId)
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  return answer(() => stateOfAccess(guildId))
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const discordId = claimedDiscordId(request, body?.discordId)
  const guildId = typeof body?.guildId === "string" ? body.guildId : ""
  const access = await verifyControlPanelGuildAccess(request, discordId, guildId)
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  return answer(async () => {
    await slowDown(discordId)
    await decideAccess({ discordId, guildId, id: body.id, step: body.step, hours: body.hours })
    return stateOfAccess(guildId)
  })
}
