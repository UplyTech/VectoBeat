import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { readToday } from "@/lib/team/today"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "today", "see")
  if (!guard.ok) return guard.response
  return teamAnswer(() => readToday(guard.role))
}
