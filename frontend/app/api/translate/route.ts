import { type NextRequest, NextResponse } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { claimedDiscordId, requireUser } from "@/lib/route-guards"
import { isSameOriginRequest } from "@/lib/same-origin"
import { listTexts, mySuggestions, nameMe, suggest, withdrawSuggestion } from "@/lib/translations"

/** Sentences to translate. Everybody can look; signed in, one's own suggestions are marked. `mine=1` lists only those. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams
  if (query.get("mine")) {
    const guard = await requireUser(request)
    if (!guard.ok) return guard.response
    return answer(() => mySuggestions(guard.discordId, { language: query.get("language"), state: query.get("state"), page: query.get("page") }))
  }
  const guard = claimedDiscordId(request) ? await requireUser(request) : null
  return answer(() =>
    listTexts(
      { language: query.get("language"), part: query.get("part"), area: query.get("area"), state: query.get("state"), order: query.get("order"), q: query.get("q"), page: Number(query.get("page")) },
      guard?.ok ? guard.discordId : null,
    ),
  )
}

/** Runs a change of a signed-in person that comes from our own pages, not too many in a minute. */
const change = async (request: NextRequest, work: (_person: { discordId: string; name?: string | null }, _body: Record<string, unknown>) => Promise<unknown>) => {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  return answer(async () => {
    await slowDown(guard.discordId)
    return work({ discordId: guard.discordId, name: guard.user?.displayName || guard.user?.username }, body ?? {})
  })
}

export const POST = async (request: NextRequest) => change(request, (person, body) => suggest({ ...person, named: body.named === true, language: body.language, hash: body.hash, words: body.words }))

/** On the list of helpers or off it. */
export const PATCH = async (request: NextRequest) => change(request, (person, body) => nameMe({ ...person, named: body.named === true }))

/** Takes back a suggestion that nobody has accepted yet. */
export const DELETE = async (request: NextRequest) => change(request, (person, body) => withdrawSuggestion(person.discordId, body.id))
