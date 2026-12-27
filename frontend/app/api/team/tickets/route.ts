import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { listTickets, ticketPeople } from "@/lib/team/tickets"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "tickets", "see")
  if (!guard.ok) return guard.response
  const query = request.nextUrl.searchParams
  return teamAnswer(async () => {
    const [list, people] = await Promise.all([
      listTickets({ status: query.get("status"), who: query.get("who"), q: query.get("q"), page: Number(query.get("page")) }, guard.discordId),
      ticketPeople(),
    ])
    return { ...list, people }
  })
}
