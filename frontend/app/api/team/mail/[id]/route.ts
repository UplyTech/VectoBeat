import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { answerMail, changeMail, readMail } from "@/lib/team/mailbox"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: NextRequest, { params }: Context) {
  const guard = await requireTeam(request, "mail", "see")
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(async () => ({ mail: await readMail(id), me: { id: guard.discordId, name: guard.name } }))
}

/** Answers a mail; it becomes a ticket on the way. */
export async function POST(request: NextRequest, { params }: Context) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "mail", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => answerMail({ actor: guard, role: guard.role, id, text: body.text, status: body.status }))
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "mail", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => changeMail({ actor: guard, id, step: body.step }))
}
