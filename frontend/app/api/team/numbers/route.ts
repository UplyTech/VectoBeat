import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { readNumbers } from "@/lib/team/numbers"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "today", "see")
  if (!guard.ok) return guard.response
  return teamAnswer(() => readNumbers(guard.role))
}
