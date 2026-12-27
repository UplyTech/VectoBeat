import { type NextRequest, NextResponse } from "next/server"
import { listContactMessages, updateContactMessage } from "@/lib/db"
import { recipientLanguage } from "@/lib/email-language"
import { sendContactReplyEmail } from "@/lib/email-notifications"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "tickets", "see", discordId)
  if (!guard.ok) return guard.response

  const messages = await listContactMessages({ scope: "contact" })
  return NextResponse.json({ messages })
}

export async function PUT(request: NextRequest) {
  try {
    const { discordId, messageId, status, response, priority } = await request.json()
    if (!discordId || !messageId) {
      return NextResponse.json({ error: "discordId and messageId are required" }, { status: 400 })
    }

    const guard = await requireTeam(request, "tickets", "change", discordId)
    if (!guard.ok) return guard.response
    await auditTeam(guard, "tickets", "answer_message", messageId)

    const updated = await updateContactMessage(messageId, {
      status,
      response,
      priority,
      respondedBy: response ? discordId : undefined,
    })
    if (!updated) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 })
    }
    if (updated.email && response) {
      void sendContactReplyEmail({
        to: updated.email,
        name: updated.name,
        subject: updated.subject,
        message: response,
        // Staff sends this request, so its language says nothing about the reader.
        language: await recipientLanguage({ email: updated.email }),
      })
    }
    return NextResponse.json({ message: updated })
  } catch (error) {
    console.error("[VectoBeat] Failed to update contact message:", error)
    return NextResponse.json({ error: "Unable to update message" }, { status: 500 })
  }
}
