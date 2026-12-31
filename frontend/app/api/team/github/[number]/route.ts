import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { changeIssue, commentIssue, readIssue } from "@/lib/team/github"

type Context = { params: Promise<{ number: string }> }

export async function GET(request: NextRequest, { params }: Context) {
  const guard = await requireTeam(request, "github", "see")
  if (!guard.ok) return guard.response
  const { number } = await params
  return teamAnswer(() => readIssue(number))
}

/** Writes a comment. */
export async function POST(request: NextRequest, { params }: Context) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "github", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { number } = await params
  return teamAnswer(() => commentIssue({ actor: guard, number, text: body.text }))
}

/** Closes, reopens or changes the labels. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "github", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { number } = await params
  return teamAnswer(() => changeIssue({ actor: guard, number, state: body.state, reason: body.reason, labels: body.labels }))
}
