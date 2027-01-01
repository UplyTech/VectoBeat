/** Mails with an answer of the team. */
import { sendNotificationEmail } from "@/lib/mailer"
import { escapeMarkdown as md, renderMarkdownEmail } from "@/lib/email-templates"
import { supportAddress } from "@/lib/team/mail-thread"
import type { UiLanguage } from "@/lib/ui-language-detect"
import { speaker, normalizedAppUrl } from "./common"

/** The whole answer of the team as a mail, in one thread with the mails before it. Written by people, so it is shown as plain text. */
export const sendTicketReplyEmail = async ({
  to,
  name,
  subject,
  text,
  hasDesk,
  thread,
  language,
}: {
  to: string
  name: string
  subject?: string | null
  text: string
  /** The customer can also read and answer in the support desk. */
  hasDesk: boolean
  thread: { messageId: string; inReplyTo?: string | null; references?: string[] }
  language: UiLanguage
}) => {
  const say = speaker(language)
  const topic = subject?.replace(/^((re|aw|antwort|fwd?|wg):\s*)+/i, "").trim() || say({ en: "Your message to VectoBeat", de: "Deine Nachricht an VectoBeat" })
  const answerTo = supportAddress()
  const how = answerTo
    ? say({ en: "Do you want to add something? Just answer this mail.", de: "Möchtest du etwas ergänzen? Antworte einfach auf diese Mail." })
    : say({ en: "Do you want to add something? Write to us in the support desk.", de: "Möchtest du etwas ergänzen? Schreib uns im Support-Bereich." })
  const result = await sendNotificationEmail({
    about: "needed",
    to,
    subject: `Re: ${topic}`,
    preview: text.slice(0, 140),
    text: `${text}\n\n${how}`,
    thread,
    ...(answerTo ? { replyTo: answerTo } : {}),
    html: renderMarkdownEmail({
      language,
      title: topic,
      markdown: `${text.split(/\n{2,}/).map((part) => part.split("\n").map(md).join("  \n")).join("\n\n")}\n\n---\n\n${how}`,
      ...(hasDesk || !answerTo ? { button: { label: say({ en: "Open the ticket", de: "Ticket öffnen" }), url: `${normalizedAppUrl}/support-desk` } } : {}),
      footer: say({ en: `You get this mail because you wrote to us, ${name}.`, de: `Du bekommst diese Mail, weil du uns geschrieben hast, ${name}.` }),
    }),
  })
  return { subject: `Re: ${topic}`, ...result }
}

export const sendContactReplyEmail = async ({
  to,
  name,
  subject,
  message,
  language,
}: {
  to: string
  name: string
  subject?: string | null
  message: string
  language: UiLanguage
}) => {
  const say = speaker(language)
  const topic = subject?.trim() || say({ en: "Your message to VectoBeat", de: "Deine Nachricht an VectoBeat" })
  return sendNotificationEmail({
    about: "needed",
    to,
    subject: `Re: ${topic}`,
    preview: message.slice(0, 140),
    html: renderMarkdownEmail({
      language,
      title: topic,
      markdown: `${name ? say({ en: `Hi ${md(name)},`, de: `Hallo ${md(name)},` }) : say({ en: "Hi,", de: "Hallo," })}

${say({ en: "here is our answer to your message:", de: "hier ist unsere Antwort auf deine Nachricht:" })}

${message}

${say({ en: "Do you have another question? Just reply to this mail.", de: "Hast du noch eine Frage? Antworte einfach auf diese Mail." })}`,
      footer: say({ en: "You get this mail because you wrote to us.", de: "Du bekommst diese Mail, weil du uns geschrieben hast." }),
    }),
  })
}
