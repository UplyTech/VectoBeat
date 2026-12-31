import { type NextRequest } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { announce, cancelEvent, chooseServer, suggestPlaylist, votePlaylist } from "@/lib/community/events"
import { requireTeam, requireUser } from "@/lib/route-guards"

/** Playlist of the week: suggest one or vote. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    if (body?.step === "vote") return votePlaylist(guard.discordId, body.playlistId)
    return suggestPlaylist({ id: guard.discordId, name: guard.user?.displayName || guard.user?.username }, body)
  })
}

/** Quiz evenings, listening parties and the server of the month are set by the team. */
export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireTeam(request, "forum", "change", body?.discordId)
  if (!guard.ok) return guard.response
  return answer(() => (body?.step === "cancel" ? cancelEvent(body.eventId) : body?.step === "server" ? chooseServer(body.server) : announce(body)))
}
