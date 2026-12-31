import { NextRequest, NextResponse } from "next/server"
import {
  appendContactMessageThread,
  getContactMessageThread,
  getUserRole,
  updateContactMessage,
  getContactMessageById,
  recordBotActivityEvent,
  getUserSubscriptions,
  getUserContact,
  setUserRole,
  type SubscriptionSummary,
  type SerializedContactMessageThread,
} from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { recipientLanguage } from "@/lib/email-language"
import { sendTicketEventEmail } from "@/lib/email-notifications"
import { supportAnswered } from "@/lib/push/messages"
import { logError } from "@/lib/utils/error-handling"
import { normalizeTierId } from "@/lib/memberships"
import { auditTeam } from "@/lib/team/audit"
import { isTeamRole, may } from "@/lib/team/roles"
import { memberMaySetTicketStatus } from "@/lib/ticket-status"
import { answer, slowDown } from "@/lib/community/core"
import { extensionOf, FILE_TYPES, refuseFile, safeFileName } from "@/lib/team/files"

const FILES_AT_ONCE = 5

// Who may answer tickets sees and answers every ticket (lib/team/roles.ts); everyone else only their own.

type VerifiedUser = Awaited<ReturnType<typeof verifyRequestForUser>>["user"]

const authenticate = async (request: NextRequest) => {
  const discordId = request.nextUrl.searchParams.get("discordId")?.trim() || ""
  if (!discordId) return null
  const auth = await verifyRequestForUser(request, discordId)
  if (!auth.valid) return null
  const role = await getUserRole(discordId)
  return { discordId, role, isStaff: may(role, "tickets", "change"), user: auth.user }
}

const ownsTicket = async (
  discordId: string,
  user: VerifiedUser,
  ticketEmail: string | null | undefined,
  messages: SerializedContactMessageThread[] | null | undefined,
) => {
  if (messages?.some((msg) => msg.role === "member" && msg.authorId === discordId)) return true
  const email = ticketEmail?.trim().toLowerCase()
  if (!email) return false
  const contact = await getUserContact(discordId)
  const own = [contact.email, user?.email].map((value) => value?.trim().toLowerCase()).filter(Boolean)
  return own.includes(email)
}

export async function GET(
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

  const ticket = await getContactMessageThread(ticketId)
  if (!ticket || (!caller.isStaff && !(await ownsTicket(caller.discordId, caller.user, ticket.email, ticket.messages)))) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 })
  }

  let subscription: { tier: string; serverName: string | null } | null = null
  const memberMessage = ticket.messages?.find(
    (msg: SerializedContactMessageThread) => msg.role === "member" && msg.authorId,
  )
  const requesterId = memberMessage?.authorId || null
  if (requesterId) {
    try {
      const subs = await getUserSubscriptions(requesterId)
      const activeStatuses = new Set(["active", "trialing", "pending"])
      const tierOrder = ["free", "starter", "pro", "enterprise"]
      let best = "free"
      let bestServer: string | null = null
      for (const sub of subs as SubscriptionSummary[]) {
        if (!activeStatuses.has((sub.status || "").toLowerCase())) continue
        const tier = normalizeTierId(sub.tier)
        const currentIdx = tierOrder.indexOf(best)
        const nextIdx = tierOrder.indexOf(tier)
        if (nextIdx > currentIdx) {
          best = tier
          bestServer = sub.name || sub.discordServerId || null
        }
      }
      subscription = { tier: best, serverName: bestServer }
    } catch (error) {
      console.error("[VectoBeat] Failed to resolve ticket subscription:", error)
    }
  }

  return NextResponse.json({ ...ticket, subscription })
}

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
  const attachments: Array<{ name: string; type: string; size: number; content: string }> = []

  for (const [key, value] of body.entries()) {
    if (value instanceof File && key.startsWith("attachment_")) {
      // The check in the browser is only a courtesy. What may be kept is decided here.
      const name = safeFileName(value.name)
      const refused = attachments.length >= FILES_AT_ONCE ? "count" : refuseFile(name, value.size)
      if (refused) return NextResponse.json({ error: `attachment_${refused}`, name }, { status: 400 })
      const buffer = Buffer.from(await value.arrayBuffer())
      attachments.push({
        name,
        type: FILE_TYPES.get(extensionOf(name))!,
        size: value.size,
        content: buffer.toString("base64"),
      })
    }
  }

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
  if (entry && ticket.email && caller.isStaff) {
    void sendTicketEventEmail({
      to: ticket.email,
      customerName: ticket.name,
      ticketId: ticket.id,
      subject: ticket.subject,
      status: ticket.status,
      event: "response",
      responder: authorName || "VectoBeat Support",
      messagePreview: normalizedMessage.slice(0, 400) || null,
      language: await recipientLanguage({ email: ticket.email }),
    })
  }

  if (statusUpdate) {
    await updateContactMessage(ticketId, { status: statusUpdate })
    // Partner role only when staff really moves the ticket to "accepted",
    // not when an already accepted ticket is saved again.
    if (caller.isStaff && isPartnerTicket && statusUpdate === "accepted" && ticket.status !== "accepted") {
      try {
        const fullTicket = await getContactMessageThread(ticketId)
        const requester = fullTicket?.messages?.find((msg: any) => msg.role === "member" && msg.authorId)?.authorId
        // Somebody of the team keeps the team role.
        if (requester && !isTeamRole(await getUserRole(requester))) {
          await setUserRole(requester, "partner")
        }
      } catch (error) {
        console.error("[VectoBeat] Failed to assign partner role:", error)
      }
    }
    if (ticket.email && statusUpdate !== ticket.status) {
      void sendTicketEventEmail({
        to: ticket.email,
        customerName: ticket.name,
        ticketId: ticket.id,
        subject: ticket.subject,
        status: statusUpdate,
        event: "status",
        // Members change only their own tickets, so their request tells the language.
        language: await recipientLanguage(caller.isStaff ? { email: ticket.email } : { discordId, request }),
      })
    }
  }

  // Track ticket activity for admin logs.
  await recordBotActivityEvent({
    type: "ticket.update",
    name: ticket.subject ?? "support_ticket",
    guildId: null,
    success: true,
    metadata: {
      ticketId,
      status: statusUpdate ?? ticket.status,
      authorId: discordId,
      hasMessage: Boolean(normalizedMessage),
      attachments: attachments.map((a) => ({ name: a.name, type: a.type, size: a.size })),
    },
  })

  return NextResponse.json(
    entry ?? { ticketId, status: statusUpdate ?? ticket.status },
    { status: entry ? 201 : 200 },
  )
}
