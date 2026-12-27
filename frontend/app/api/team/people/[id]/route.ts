import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { readPerson } from "@/lib/team/people"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireTeam(request, "people", "see")
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => readPerson(id))
}
