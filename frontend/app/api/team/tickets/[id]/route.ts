import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { accessFor } from "@/lib/support/access"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { answerTicket, changeTicket, readTicket, ticketPeople } from "@/lib/team/tickets"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: NextRequest, { params }: Context) {
  const guard = await requireTeam(request, "tickets", "see")
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(async () => {
    const [detail, people] = await Promise.all([readTicket(id), ticketPeople()])
    const access = detail.ticket.guild ? await accessFor(detail.ticket.guild.id) : null
    return { ...detail, access, people, me: { id: guard.discordId, name: guard.name } }
  })
}

/** Sends an answer to the customer. */
export async function POST(request: NextRequest, { params }: Context) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "tickets", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => answerTicket({ actor: guard, role: guard.role, id, text: body.text, status: body.status }))
}

/** Person in charge, status, urgency or an internal note. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "tickets", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => changeTicket({ actor: guard, id, assign: body.assign, status: body.status, priority: body.priority, note: body.note }))
}
