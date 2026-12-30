import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { progress, waitingSuggestions } from "@/lib/translations"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "translations", "see")
  if (!guard.ok) return guard.response
  const query = request.nextUrl.searchParams
  return teamAnswer(async () => {
    const [list, languages] = await Promise.all([waitingSuggestions({ language: query.get("language"), state: query.get("state"), page: Number(query.get("page")) }), progress()])
    return { ...list, languages }
  })
}
