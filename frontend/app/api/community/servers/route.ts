import { type NextRequest, NextResponse } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { agree, disagree, joinParty } from "@/lib/community/events"
import { redeem } from "@/lib/community/pro-days"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"

/** Things a person decides for a server they run: listening party, server of the month, Pro days. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const access = await verifyControlPanelGuildAccess(request, body?.discordId, body?.guildId)
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  const person = access.subscription.discordId
  const guild = { id: access.subscription.discordServerId, name: access.subscription.name }
  return answer(async () => {
    await slowDown(person)
    if (body?.step === "party") return joinParty(person, guild, body.eventId, body.on === true)
    if (body?.step === "month") return body.on === true ? agree(person, guild, body) : disagree(guild.id)
    return redeem(person, guild, body?.days)
  })
}
