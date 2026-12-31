import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { mergePull } from "@/lib/team/github"

/** Takes a change into the main branch. Only the owner gets past mergePull. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ number: string }> }) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "github", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { number } = await params
  return teamAnswer(() => mergePull({ actor: guard, role: guard.role, number, sha: body.sha, sure: body.sure }))
}
