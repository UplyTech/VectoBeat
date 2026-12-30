import { type NextRequest, NextResponse } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { claimedDiscordId, requireUser } from "@/lib/route-guards"
import { isSameOriginRequest } from "@/lib/same-origin"
import { listTexts, nameMe, suggest } from "@/lib/translations"

/** Sentences to translate. Everybody can look; signed in, one's own suggestions are marked. */
export async function GET(request: NextRequest) {
  const guard = claimedDiscordId(request) ? await requireUser(request) : null
  const query = request.nextUrl.searchParams
  return answer(() => listTexts({ language: query.get("language"), part: query.get("part"), state: query.get("state"), q: query.get("q"), page: Number(query.get("page")) }, guard?.ok ? guard.discordId : null))
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  const person = { discordId: guard.discordId, name: guard.user?.displayName || guard.user?.username, named: body?.named === true }
  return answer(async () => {
    await slowDown(guard.discordId)
    return suggest({ ...person, language: body?.language, hash: body?.hash, words: body?.words })
  })
}

/** On the list of helpers or off it. */
export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  return answer(async () => {
    await slowDown(guard.discordId)
    return nameMe({ discordId: guard.discordId, name: guard.user?.displayName || guard.user?.username, named: body?.named === true })
  })
}
