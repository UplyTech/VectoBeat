import type { NextRequest } from "next/server"
import { KeyRefused, twitchSignIn } from "@/lib/connections/services"
import { arrive, callbackUrl, comeBack, refuse } from "@/lib/connections/sign-in"
import { saveServer } from "@/lib/connections/store"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { logError } from "@/lib/utils/error-handling"

export async function GET(request: NextRequest) {
  const note = comeBack(request)
  if (!note) return refuse()
  const page = `/control-panel?view=connections&guild=${note.guildId}`
  const code = request.nextUrl.searchParams.get("code") ?? ""
  if (!/^\w{10,100}$/.test(code)) return arrive(page, "cancelled")
  // The rights may have changed while the person was at Twitch.
  const access = await verifyControlPanelGuildAccess(request, note.discordId, note.guildId)
  if (!access.ok) return arrive(page, "failed")
  try {
    const { username, keys } = await twitchSignIn(code, callbackUrl("/api/connections/twitch/callback"))
    await saveServer(note.guildId, "twitch", note.discordId, { ...keys, on: true }, { username })
    return arrive(page, "twitch")
  } catch (error) {
    if (!(error instanceof KeyRefused)) logError("[VectoBeat] Twitch was not connected:", error)
    return arrive(page, "failed")
  }
}
