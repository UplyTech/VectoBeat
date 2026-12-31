import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { progress, reviewMany, waitingSuggestions } from "@/lib/translations"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "translations", "see")
  if (!guard.ok) return guard.response
  const query = request.nextUrl.searchParams
  return teamAnswer(async () => {
    const [list, languages] = await Promise.all([
      waitingSuggestions({ language: query.get("language"), state: query.get("state"), area: query.get("area"), q: query.get("q"), page: Number(query.get("page")) }),
      progress(),
    ])
    return { ...list, languages }
  })
}

/** The same decision for several at once. */
export async function POST(request: NextRequest) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "translations", "change", body.discordId)
  if (!guard.ok) return guard.response
  return teamAnswer(() => reviewMany({ actor: guard, ids: body.ids, step: body.step, reason: body.reason }))
}
