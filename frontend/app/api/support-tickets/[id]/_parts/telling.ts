/** Mails an answer and writes the activity down. */
import { getContactMessageById, recordBotActivityEvent } from "@/lib/db"
import { recipientLanguage } from "@/lib/email-language"
import { sendTicketEventEmail } from "@/lib/email-notifications"

type Ticket = NonNullable<Awaited<ReturnType<typeof getContactMessageById>>>

/** The mail to the person who asked. */
export const tellAnswer = async (ticket: Ticket, authorName: string | null, normalizedMessage: string) => {
  const language = await recipientLanguage({ email: ticket.email })
  void sendTicketEventEmail({
    to: ticket.email,
    customerName: ticket.name,
    ticketId: ticket.id,
    subject: ticket.subject,
    status: ticket.status,
    event: "response",
    responder: authorName || "VectoBeat Support",
    messagePreview: normalizedMessage.slice(0, 400) || null,
    language,
  })
}

type Activity = { ticket: Ticket; ticketId: string; statusUpdate: string | null | undefined; discordId: string; hasMessage: boolean; attachments: Array<{ name: string; type: string; size: number }> }

export const noteActivity = async ({ ticket, ticketId, statusUpdate, discordId, hasMessage, attachments }: Activity) => {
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
      hasMessage,
      attachments: attachments.map((a) => ({ name: a.name, type: a.type, size: a.size })),
    },
  })
}
