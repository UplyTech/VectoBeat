import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { audited } from "@/lib/team/audit"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { checkUplytech, readUplytech } from "@/lib/uplytech/state"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "uplytech", "see")
  if (!guard.ok) return guard.response
  return teamAnswer(() => readUplytech())
}

/** "Check now": asks UplyTech at once and forgets what was stored about plans. */
export async function POST(request: NextRequest) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "uplytech", "change", body.discordId)
  if (!guard.ok) return guard.response
  return teamAnswer(() => audited({ actor: guard, area: "uplytech", action: "check_uplytech" }, async () => ({ checks: await checkUplytech(), state: await readUplytech() })))
}
