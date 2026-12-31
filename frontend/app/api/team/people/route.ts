import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { findPeople } from "@/lib/team/people"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "people", "see")
  if (!guard.ok) return guard.response
  return teamAnswer(() => findPeople(request.nextUrl.searchParams.get("q")))
}
