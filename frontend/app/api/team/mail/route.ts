import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { listMails, mailboxSetup, syncMailbox } from "@/lib/team/mailbox"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "mail", "see")
  if (!guard.ok) return guard.response
  const query = request.nextUrl.searchParams
  return teamAnswer(async () => {
    const setup = mailboxSetup()
    const list = await listMails({ box: query.get("box"), q: query.get("q"), page: Number(query.get("page")) })
    return { ...list, missing: setup.ready ? [] : setup.missing }
  })
}

/** Looks for new mails right now. */
export async function POST(request: NextRequest) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "mail", "change", body.discordId)
  if (!guard.ok) return guard.response
  return teamAnswer(async () => {
    // Opening the page fetches too; only the button is an action of its own.
    if (body.force === true) await auditTeam(guard, "mail", "fetch_mail")
    return syncMailbox({ force: body.force === true })
  })
}
