import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { readTeamLog } from "@/lib/team/log"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "logs", "see")
  if (!guard.ok) return guard.response
  const query = request.nextUrl.searchParams
  return teamAnswer(() => readTeamLog({ area: query.get("area"), page: Number(query.get("page")) }))
}
