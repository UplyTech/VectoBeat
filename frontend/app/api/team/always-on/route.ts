import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { decideAlwaysOn, listAlwaysOn } from "@/lib/support/always-on"
import { cleanText, readBody, teamAnswer } from "@/lib/team/errors"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "people", "see")
  if (!guard.ok) return guard.response
  return teamAnswer(() => listAlwaysOn())
}

export async function PATCH(request: NextRequest) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "people", "change", body.discordId)
  if (!guard.ok) return guard.response
  return teamAnswer(() => decideAlwaysOn({ actor: guard, guildId: cleanText(body.guildId, 20), step: body.step }))
}
