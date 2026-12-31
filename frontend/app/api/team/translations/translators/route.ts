import type { NextRequest } from "next/server"
import { decideTranslator, listTranslators } from "@/lib/community/translators"
import { requireTeam } from "@/lib/route-guards"
import { audited } from "@/lib/team/audit"
import { readBody, teamAnswer } from "@/lib/team/errors"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "translations", "see")
  if (!guard.ok) return guard.response
  return teamAnswer(async () => ({ translators: await listTranslators() }))
}

/** Takes somebody in, or declines, with a message that the person gets. */
export async function POST(request: NextRequest) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "translations", "change", body.discordId)
  if (!guard.ok) return guard.response
  return teamAnswer(() =>
    audited({ actor: guard, area: "translations", action: body.state === "in" ? "translator_in" : "translator_out", target: String(body.id ?? ""), details: { language: String(body.language ?? "").slice(0, 12) } }, () =>
      decideTranslator({ discordId: String(body.id ?? ""), language: body.language, state: body.state, message: body.message, by: guard.discordId }),
    ),
  )
}
