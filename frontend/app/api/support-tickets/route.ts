import { type NextRequest, NextResponse } from "next/server"
import {
  appendContactMessageThread,
  createContactMessage,
  listContactMessagesByEmail,
  getUserContact,
} from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { recipientLanguage } from "@/lib/email-language"
import { sendTicketEventEmail } from "@/lib/email-notifications"
import { answer, clean, slowDown } from "@/lib/community/core"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const auth = await verifyRequestForUser(request, discordId)
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const contact = await getUserContact(discordId)
  // The email picks whose tickets are listed, so only the caller's own
  // addresses (stored contact or profile) are accepted.
  const ownEmails = [contact.email, auth.user?.email]
    .map((value) => (value || "").trim().toLowerCase())
    .filter(Boolean)
  const emailParam = (request.nextUrl.searchParams.get("email") || "").trim().toLowerCase()
  if (emailParam && !ownEmails.includes(emailParam)) {
    return NextResponse.json({ error: "email_not_owned" }, { status: 403 })
  }
  const email = emailParam || ownEmails[0] || ""
  if (!email) {
    return NextResponse.json({ error: "No email on file for this account." }, { status: 400 })
  }

  const tickets = await listContactMessagesByEmail(email, 25, { scope: "ticket" })
  return NextResponse.json({ tickets })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const name = clean(body?.name, 120)
    const discordId = typeof body?.discordId === "string" ? body.discordId.trim() : ""
    const category = clean(body?.category, 80) || "General"
    const priority = clean(body?.priority, 20) || "normal"
    const message = clean(body?.message, 10_000)
    const subjectInput = clean(body?.subject, 190)

    if (!name || !discordId || !message) {
      return NextResponse.json({ error: "Name, discordId, and message are required" }, { status: 400 })
    }

    const auth = await verifyRequestForUser(request, discordId)
    if (!auth.valid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tooFast = await answer(() => slowDown(discordId))
    if (!tooFast.ok) return tooFast

    const contact = await getUserContact(discordId)
    const own = (contact.email || auth.user?.email || "").trim().toLowerCase()
    const email = own || clean(body?.email, 190).toLowerCase()
    if (!EMAIL.test(email)) {
      return NextResponse.json({ error: "Please add an email to your account before submitting tickets." }, { status: 400 })
    }

    const subject = subjectInput || `[${category}][${priority}] Ticket`
    const isPartner = category.toLowerCase().includes("partner") || subject.toLowerCase().includes("partner")
    const ticket = await createContactMessage({
      name,
      email,
      subject,
      message,
      topic: category,
      priority,
      status: isPartner ? "waiting" : undefined,
      source: "desk",
    })
    if (!ticket) return NextResponse.json({ error: "Unable to submit ticket" }, { status: 503 })
    {
      // Store the initial customer message in the thread to distinguish tickets from general contact entries.
      await appendContactMessageThread({
        ticketId: ticket.id,
        authorId: discordId,
        authorName: name,
        role: "member",
        body: message,
        attachments: null,
      })
      // An address typed into the form may belong to somebody else, so nothing is sent there on its own.
      if (own) {
        void sendTicketEventEmail({
          to: own,
          customerName: ticket.name,
          ticketId: ticket.id,
          subject: ticket.subject,
          status: ticket.status,
          event: "created",
          language: await recipientLanguage({ discordId, request }),
        })
      }
    }
    return NextResponse.json({ ticket })
  } catch (error) {
    console.error("[VectoBeat] Support ticket error:", error)
    return NextResponse.json({ error: "Unable to submit ticket" }, { status: 500 })
  }
}
