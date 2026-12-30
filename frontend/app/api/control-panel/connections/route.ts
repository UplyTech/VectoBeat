import { type NextRequest, NextResponse } from "next/server"
import { CommunityError, answer, type Db } from "@/lib/community/core"
import { twitchReady, twitchSignOut, type TwitchKeys } from "@/lib/connections/services"
import { findServer, newOverlay, open, removeServer, saveServer } from "@/lib/connections/store"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { isJsonRequest, isSameOriginRequest } from "@/lib/same-origin"

type StoredTwitch = TwitchKeys & { on?: boolean }

const show = async (guildId: string) => {
  const [twitch, overlay]: Array<Db | null> = await Promise.all([findServer(guildId, "twitch"), findServer(guildId, "overlay")])
  return {
    twitchReady: twitchReady(),
    twitch: twitch && { username: twitch.username, broken: Boolean(twitch.brokenAt), on: open<StoredTwitch>(twitch as never)?.on !== false },
    overlay: (overlay && open<{ secret: string }>(overlay as never)?.secret) || null,
  }
}

/** Twitch and the overlay of one server. Only for people who manage it. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const guildId = searchParams.get("guildId") ?? ""
  const access = await verifyControlPanelGuildAccess(request, searchParams.get("discordId") ?? "", guildId)
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  return answer(() => show(guildId))
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request) || !isJsonRequest(request)) return NextResponse.json({ error: "cross_origin_forbidden" }, { status: 403 })
  const { guildId: given, discordId: person, step, on } = await request.json().catch(() => ({}))
  const [guildId, discordId] = [String(given ?? ""), String(person ?? "")]
  const access = await verifyControlPanelGuildAccess(request, discordId, guildId)
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  return answer(async () => {
    const twitch = await findServer(guildId, "twitch")
    const keys = twitch && open<StoredTwitch>(twitch as never)
    if (step === "overlay-new") await newOverlay(guildId, discordId)
    else if (step === "overlay-remove") await removeServer(guildId, "overlay")
    else if (step === "twitch-remove") {
      if (keys) await twitchSignOut(keys)
      await removeServer(guildId, "twitch")
    } else if (step === "twitch-switch" && twitch && keys) await saveServer(guildId, "twitch", twitch.createdBy, { ...keys, on: on === true }, { username: twitch.username })
    else throw new CommunityError("unknown_step")
    return show(guildId)
  })
}
