/** Mails about requests. */
import { sendNotificationEmail } from "@/lib/mailer"
import { escapeMarkdown as md, renderMarkdownEmail } from "@/lib/email-templates"
import { supportAddress, ticketMessageId } from "@/lib/team/mail-thread"
import type { Words } from "@/lib/i18n/translate"
import type { UiLanguage } from "@/lib/ui-language-detect"
import { speaker, normalizedAppUrl } from "./common"

type TicketEvent = "created" | "response" | "status"

const TICKET_STATUS: Record<string, Words> = {
  waiting: { en: "Waiting", de: "Wartet" },
  accepted: { en: "Accepted", de: "Angenommen" },
  declined: { en: "Declined", de: "Abgelehnt" },
  open: { en: "Open", de: "Offen" },
  resolved: { en: "Resolved", de: "Gelöst" },
  closed: { en: "Closed", de: "Geschlossen" },
  archived: { en: "Archived", de: "Archiviert" },
}

export const sendTicketEventEmail = async ({
  to,
  customerName,
  ticketId,
  subject,
  status,
  event,
  responder,
  messagePreview,
  language,
}: {
  to: string
  customerName: string
  ticketId: string
  subject?: string | null
  status: string
  event: TicketEvent
  responder?: string | null
  messagePreview?: string | null
  language: UiLanguage
}) => {
  const say = speaker(language)
  const plainSubject = subject || say({ en: "Your request", de: "Deine Anfrage" })
  const statusLabel = Object.hasOwn(TICKET_STATUS, status) ? say(TICKET_STATUS[status]) : status
  // Name, subject, reply text and status come from users: plain text only.
  const normalizedSubject = md(plainSubject)

  let mailSubject: string
  let title: string
  let markdown: string
  let preview: string

  if (event === "created") {
    mailSubject = say({ en: `We have your ticket: ${plainSubject}`, de: `Dein Ticket ist da: ${plainSubject}` })
    title = say({ en: "We have your ticket", de: "Dein Ticket ist da" })
    preview = say({
      en: "We usually reply within 2 working days, paid plans first.",
      de: "Wir antworten meist innerhalb von 2 Werktagen, bezahlte Pläne zuerst.",
    })
    markdown = `${say({ en: `Hi ${md(customerName)}, thanks for writing to us about **${normalizedSubject}**.`, de: `Hallo ${md(customerName)}, danke für deine Nachricht zu **${normalizedSubject}**.` })} ${preview}

${say({ en: "Do you want to add something? You can write more or attach a file in the ticket.", de: "Möchtest du etwas ergänzen? Im Ticket kannst du weiterschreiben oder eine Datei anhängen." })}`
  } else if (event === "response") {
    mailSubject = say({ en: `Reply to your ticket: ${plainSubject}`, de: `Antwort auf dein Ticket: ${plainSubject}` })
    title = responder
      ? say({ en: `${responder} replied to you`, de: `${responder} hat dir geantwortet` })
      : say({ en: "You have a reply", de: "Du hast eine Antwort" })
    preview = messagePreview || say({ en: "The reply is a file. You find it in the ticket.", de: "Die Antwort ist eine Datei. Du findest sie im Ticket." })
    markdown = `${say({ en: `About **${normalizedSubject}**:`, de: `Es geht um **${normalizedSubject}**:` })}

> ${md(preview)}

${say({ en: "You can answer in the ticket or close it there.", de: "Im Ticket kannst du antworten oder es schließen." })}`
  } else {
    mailSubject = say({ en: `Ticket ${statusLabel.toLowerCase()}: ${plainSubject}`, de: `Neuer Status deines Tickets: ${statusLabel}` })
    title = say({ en: `Your ticket: ${statusLabel}`, de: `Dein Ticket: ${statusLabel}` })
    preview = say({ en: `New status: ${statusLabel}`, de: `Neuer Status: ${statusLabel}` })
    markdown = `${say({ en: `Your ticket **${normalizedSubject}** has a new status: **${md(statusLabel)}**.`, de: `Dein Ticket **${normalizedSubject}** hat einen neuen Status: **${md(statusLabel)}**.` })}

${say({ en: "Is something still open? Then write to us in the ticket.", de: "Ist noch etwas offen? Dann schreib uns im Ticket." })}`
  }

  const answerTo = supportAddress()
  return sendNotificationEmail({
    about: "needed",
    to,
    subject: mailSubject,
    // An answer to this mail finds back to the ticket.
    thread: { messageId: ticketMessageId(ticketId) },
    ...(answerTo ? { replyTo: answerTo } : {}),
    preview,
    html: renderMarkdownEmail({
      language,
      title,
      markdown,
      button: { label: say({ en: "Open the ticket", de: "Ticket öffnen" }), url: `${normalizedAppUrl}/support-desk` },
      footer: say({
        en: `You get this mail because you opened ticket ${ticketId}.`,
        de: `Du bekommst diese Mail, weil du das Ticket ${ticketId} eröffnet hast.`,
      }),
    }),
  })
}
