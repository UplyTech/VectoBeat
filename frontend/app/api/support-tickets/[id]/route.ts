import { NextRequest, NextResponse } from "next/server"
import { appendContactMessageThread, getContactMessageThread, getContactMessageById } from "@/lib/db"
import { supportAnswered } from "@/lib/push/messages"
import { logError } from "@/lib/utils/error-handling"
import { auditTeam } from "@/lib/team/audit"
import { memberMaySetTicketStatus } from "@/lib/ticket-status"
import { answer, slowDown } from "@/lib/community/core"
import { authenticate, ownsTicket } from "./_parts/access"
import { readAttachments } from "./_parts/files"
import { tellAnswer, noteActivity } from "./_parts/telling"
import { applyStatus } from "./_parts/status"

export { GET } from "./_parts/read"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: ticketId } = await params
  if (!ticketId) {
    return NextResponse.json({ error: "Ticket ID required" }, { status: 400 })
  }

  const caller = await authenticate(request)
  if (!caller) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const { discordId, role } = caller

  const body = await request.formData()
  const messageValue = body.get("message")
  const normalizedMessage = typeof messageValue === "string" ? messageValue.trim() : ""
  const statusInput = body.get("status")
  const statusUpdate = typeof statusInput === "string" ? statusInput : null

  const ticket = await getContactMessageById(ticketId)
  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 })
  }
  if (!caller.isStaff) {
    const thread = await getContactMessageThread(ticketId)
    if (!(await ownsTicket(discordId, caller.user, ticket.email, thread?.messages))) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 })
    }
    // Accepting or declining (partner role) and archiving are staff only.
    if (statusUpdate && !memberMaySetTicketStatus(statusUpdate, ticket.status)) {
      return NextResponse.json({ error: "status_not_allowed" }, { status: 403 })
    }
  }
  const isPartnerTicket =
    ticket.topic?.toLowerCase().includes("partner") ||
    ticket.subject?.toLowerCase().includes("partner") ||
    ticket.status?.toLowerCase() === "waiting"
  if (!caller.isStaff) {
    const tooFast = await answer(() => slowDown(discordId))
    if (!tooFast.ok) return tooFast
  }
  const { attachments, refused } = await readAttachments(body)
  if (refused) return refused

  if (!normalizedMessage && !attachments.length && !statusUpdate) {
    return NextResponse.json({ error: "Add a message, attachment, or status change." }, { status: 400 })
  }

  if (caller.isStaff) await auditTeam({ discordId, name: caller.user?.displayName }, "tickets", "answer_ticket", ticketId, statusUpdate ? { status: statusUpdate } : undefined)

  // Staff may sign with a free-text name; everyone else is named from their
  // own profile, so a member cannot post as "VectoBeat Support".
  const typedAuthorName = body.get("authorName")?.toString().trim() || null
  const profileName = caller.user?.displayName?.trim() || caller.user?.username?.trim() || null
  const authorName = caller.isStaff ? typedAuthorName ?? profileName : profileName

  let entry = null
  if (normalizedMessage || attachments.length) {
    entry = await appendContactMessageThread({
      ticketId,
      authorId: discordId,
      authorName,
      role,
      body: normalizedMessage,
      attachments: attachments.length ? attachments : null,
    })

    if (!entry) {
      return NextResponse.json({ error: "Failed to append message" }, { status: 500 })
    }
  }

  // The "reply from support" mail is decided by the caller's DB role, not by
  // anything in the form: only staff replies send it.
  if (entry && caller.isStaff) void supportAnswered(ticketId).catch((error) => logError("[VectoBeat] Push message about an answer failed:", error))
  if (entry && ticket.email && caller.isStaff) await tellAnswer(ticket, authorName, normalizedMessage)

  if (statusUpdate) {
    await applyStatus({ ticketId, ticket, statusUpdate, isStaff: caller.isStaff, isPartnerTicket: Boolean(isPartnerTicket), discordId, request })
  }

  await noteActivity({ ticket, ticketId, statusUpdate, discordId, hasMessage: Boolean(normalizedMessage), attachments })

  return NextResponse.json(
    entry ?? { ticketId, status: statusUpdate ?? ticket.status },
    { status: entry ? 201 : 200 },
  )
}
