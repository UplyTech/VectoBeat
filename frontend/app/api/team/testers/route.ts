import type { NextRequest } from "next/server"
import { CommunityError } from "@/lib/community/core"
import { decideTester, listTesters } from "@/lib/community/testers"
import { requireTeam } from "@/lib/route-guards"
import { audited } from "@/lib/team/audit"
import { readBody, TeamError, teamAnswer } from "@/lib/team/errors"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "testers", "see")
  if (!guard.ok) return guard.response
  return teamAnswer(async () => ({ testers: await listTesters() }))
}

/** Takes somebody in or ends their test. */
export async function POST(request: NextRequest) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "testers", "change")
  if (!guard.ok) return guard.response
  return teamAnswer(async () => {
    try {
      const id = String(body.id ?? "")
      const actor = { discordId: guard.discordId, name: guard.user?.displayName }
      await audited({ actor, area: "testers", action: body.state === "in" ? "tester_in" : "tester_out", target: id }, () => decideTester(id, body.state))
    } catch (error) {
      throw error instanceof CommunityError ? new TeamError(error.status, error.code) : error
    }
  })
}
