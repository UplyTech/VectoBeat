import { type NextRequest, NextResponse } from "next/server"
import { answer, clean, CommunityError, slowDown } from "@/lib/community/core"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { requireUser } from "@/lib/route-guards"
import { isSameOriginRequest } from "@/lib/same-origin"
import { answerInTicket, openTicket } from "@/lib/support/customer"

/** A question from the chat in the Control Panel, or another message to it. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  const guildId = clean(body?.guildId, 20)
  // A question can name a server, but only one that this person runs.
  const access = guildId ? await verifyControlPanelGuildAccess(request, guard.discordId, guildId) : null
  if (access && !access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  const person = { discordId: guard.discordId, name: guard.user?.displayName || guard.user?.username || "" }
  return answer(async () => {
    await slowDown(guard.discordId)
    if (body?.step === "reply") return answerInTicket({ ...person, id: body.id, message: body.message })
    if (body?.step !== "open") throw new CommunityError("nothing_to_change")
    return openTicket({ ...person, source: "chat", topic: body.topic, message: body.message, withState: body.withState === true, guild: access ? { id: guildId, name: access.subscription.name } : null })
  })
}
