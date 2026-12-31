import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { askAccess, panelOf } from "@/lib/support/access"
import { cleanText, readBody, teamAnswer, TeamError } from "@/lib/team/errors"
import { readTicket } from "@/lib/team/tickets"

type Context = { params: Promise<{ id: string }> }

/** The panel of the server behind a ticket, while its owner allows it. panelOf writes the look into the log first. */
export async function GET(request: NextRequest, { params }: Context) {
  const guard = await requireTeam(request, "tickets", "change")
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(async () => {
    const { ticket } = await readTicket(cleanText(id, 64))
    if (!ticket.guild) throw new TeamError(404, "not_found")
    return panelOf({ actor: guard, guildId: ticket.guild.id })
  })
}

/** Asks the people who run the server for a look. */
export async function POST(request: NextRequest, { params }: Context) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "tickets", "change", body.discordId)
  if (!guard.ok) return guard.response
  const { id } = await params
  return teamAnswer(() => askAccess({ actor: guard, ticketId: id }))
}
