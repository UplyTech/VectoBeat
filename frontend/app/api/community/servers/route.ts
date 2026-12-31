import { type NextRequest, NextResponse } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { agree, disagree, joinParty } from "@/lib/community/events"
import { hasLaunchMonth, launchPlaces, takeLaunchMonth } from "@/lib/community/launch"
import { redeem } from "@/lib/community/pro-days"
import { signUpToTest } from "@/lib/community/testers"
import { takeTranslatorDays } from "@/lib/community/translators"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"

/** What the start still has for this server. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams
  const access = await verifyControlPanelGuildAccess(request, query.get("discordId") ?? "", query.get("guildId") ?? "")
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  return answer(async () => {
    // A server that has Pro already gains nothing from a free month, so it is not offered one.
    const places = access.tier === "free" || access.tier === "starter" ? await launchPlaces() : null
    return { places, taken: places !== null && (await hasLaunchMonth(access.subscription.discordServerId)) }
  })
}

/** Things a person decides for a server they run: listening party, server of the month, testing, Pro days. */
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
    if (body?.step === "launch") return takeLaunchMonth(person, guild)
    if (body?.step === "translator-days") return takeTranslatorDays(person, guild)
    if (body?.step === "test") return signUpToTest({ id: person, name: access.user?.displayName || access.user?.username || "" }, guild, body)
    return redeem(person, guild, body?.days)
  })
}
