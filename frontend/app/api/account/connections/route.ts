import { type NextRequest, NextResponse } from "next/server"
import { CommunityError, answer, clean } from "@/lib/community/core"
import { KeyRefused, ServiceAway, lastfmReady, listenbrainzUser } from "@/lib/connections/services"
import { listPerson, removePerson, savePerson } from "@/lib/connections/store"
import { requireUser } from "@/lib/route-guards"
import { isJsonRequest, isSameOriginRequest } from "@/lib/same-origin"

const SERVICES = ["lastfm", "listenbrainz"] as const

/** The own connections to Last.fm and ListenBrainz. The keys never leave the server. */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(async () => ({ connections: await listPerson(guard.discordId), lastfmReady: lastfmReady() }))
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request) || !isJsonRequest(request)) return NextResponse.json({ error: "cross_origin_forbidden" }, { status: 403 })
  const input = await request.json().catch(() => ({}))
  const guard = await requireUser(request, input.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    const service = SERVICES.find((name) => name === input.service)
    if (!service) throw new CommunityError("unknown_service")
    if (input.remove === true) await removePerson(guard.discordId, service)
    else if (service === "listenbrainz") {
      const token = clean(input.token, 100)
      if (!/^[\w-]{20,100}$/.test(token)) throw new CommunityError("token_refused")
      try {
        await savePerson(guard.discordId, service, await listenbrainzUser(token), token)
      } catch (error) {
        if (error instanceof KeyRefused) throw new CommunityError("token_refused")
        if (error instanceof ServiceAway) throw new CommunityError("service_away", 502)
        throw error
      }
    } else throw new CommunityError("sign_in_there")
    return { connections: await listPerson(guard.discordId), lastfmReady: lastfmReady() }
  })
}
