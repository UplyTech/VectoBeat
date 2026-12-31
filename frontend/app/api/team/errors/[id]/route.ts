import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { assignError, readError, setErrorState } from "@/lib/team/sentry"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: NextRequest, { params }: Context) {
  const guard = await requireTeam(request, "errors", "see")
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => readError(id))
}

/** Solved or open again, or who takes care of it. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "errors", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => ("person" in body ? assignError({ actor: guard, id, person: body.person }) : setErrorState({ actor: guard, id, state: body.state })))
}
