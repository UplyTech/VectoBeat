import { type NextRequest, NextResponse } from "next/server"
import { twitchReady, twitchSignInUrl } from "@/lib/connections/services"
import { callbackUrl, leave } from "@/lib/connections/sign-in"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { claimedDiscordId } from "@/lib/route-guards"

/** On to Twitch, where the streamer allows VectoBeat to write in the own chat. */
export async function GET(request: NextRequest) {
  const guildId = request.nextUrl.searchParams.get("guildId") ?? ""
  const discordId = claimedDiscordId(request)
  const access = await verifyControlPanelGuildAccess(request, discordId, guildId)
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  if (!twitchReady()) return NextResponse.json({ error: "not_configured" }, { status: 404 })
  return leave((state) => twitchSignInUrl(callbackUrl("/api/connections/twitch/callback"), state), { guildId, discordId })
}
