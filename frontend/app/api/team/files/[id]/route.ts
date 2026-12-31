import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { fileResponse } from "@/lib/team/files"
import { readMailFile } from "@/lib/team/mailbox"
import { readTicketFile } from "@/lib/team/tickets"

/** A file from a mail, or with `n` the n-th file of a message in a ticket. Always a download. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireTeam(request, "tickets", "see")
  if (!guard.ok) return guard.response
  const { id } = await params
  const n = request.nextUrl.searchParams.get("n")
  return teamAnswer(async () => fileResponse(n === null ? await readMailFile(id) : await readTicketFile(id, Number(n))))
}
