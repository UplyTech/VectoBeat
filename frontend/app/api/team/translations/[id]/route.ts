import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { reviewSuggestion } from "@/lib/translations"

/** Accepts, with a corrected wording if somebody changed it, or declines with a reason. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "translations", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => reviewSuggestion({ actor: guard, id, step: body.step, words: body.words, reason: body.reason }))
}
