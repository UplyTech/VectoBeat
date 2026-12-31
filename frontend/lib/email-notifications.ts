import type { MailTopic } from "@/lib/mail-consent"
import { sendNotificationEmail } from "@/lib/mailer"
import { escapeMarkdown as md, renderDetailsEmail, renderMarkdownEmail } from "@/lib/email-templates"
import { recipientLanguage } from "@/lib/email-language"
import { supportAddress, ticketMessageId } from "@/lib/team/mail-thread"
import { pick, type Words } from "@/lib/i18n/translate"
import { listConfirmedNewsletterSubscribers, newsletterOneClickUrl, newsletterUnsubscribeUrl } from "@/lib/newsletter"
import type { UiLanguage } from "@/lib/ui-language-detect"

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
const normalizedAppUrl = appUrl.replace(/\/$/, "")

/** `say({ en, de })` in the language of the recipient. */
const speaker =
  (language: UiLanguage) =>
  <T,>(words: Words<T>) =>
    pick(words, language)

const SECURITY_BUTTON: Words = { en: "Open your account", de: "Konto öffnen" }

export const sendWelcomeEmail = async ({ to, name, language }: { to: string; name: string; language: UiLanguage }) => {
  const say = speaker(language)
  return sendNotificationEmail({
    about: "releaseNotes",
    to,
    subject: say({ en: "Welcome to VectoBeat", de: "Willkommen bei VectoBeat" }),
    preview: say({ en: "Three steps to your first song.", de: "In drei Schritten zum ersten Lied." }),
    html: renderMarkdownEmail({
      language,
      title: say({ en: "Three steps to your first song", de: "In drei Schritten zum ersten Lied" }),
      markdown: `${say({ en: `Hi ${md(name)}, good to have you.`, de: `Hallo ${md(name)}, schön, dass du da bist.` })}

1. ${say({ en: "Invite the bot to your Discord server.", de: "Lade den Bot auf deinen Discord-Server ein." })}
2. ${say({ en: "Join a voice channel.", de: "Geh in einen Sprachkanal." })}
3. ${say({ en: "Type `/play` and the title of a song.", de: "Tippe `/play` und den Titel eines Lieds." })}

${say({ en: "Something does not work? Reply to this mail and we will help you.", de: "Etwas klappt nicht? Antworte auf diese Mail, dann helfen wir dir." })}
`,
      button: { label: say({ en: "Read the guide", de: "Anleitung lesen" }), url: `${normalizedAppUrl}/guide/first-song` },
    }),
  })
}

export const sendSecurityAlertEmail = async ({
  to,
  location,
  ipAddress,
  userAgent,
  language,
}: {
  to: string
  location?: string | null
  ipAddress?: string | null
  userAgent?: string | null
  language: UiLanguage
}) => {
  const say = speaker(language)
  const unknown = say({ en: "Unknown", de: "Unbekannt" })
  const title = say({ en: "New sign-in to your VectoBeat account", de: "Neue Anmeldung in deinem VectoBeat-Konto" })
  const check = say({
    en: "Was that you? Then there is nothing to do. If not, end the session in your account under “Security” and change your Discord password.",
    de: "Warst du das? Dann musst du nichts tun. Wenn nicht, beende die Sitzung in deinem Konto unter „Sicherheit“ und ändere dein Discord-Passwort.",
  })
  return sendNotificationEmail({
    about: "needed",
    to,
    subject: title,
    preview: check,
    html: renderDetailsEmail({
      language,
      title,
      rows: [
        [say({ en: "Place", de: "Ort" }), location || unknown],
        [say({ en: "IP address", de: "IP-Adresse" }), ipAddress || unknown],
        [say({ en: "Device", de: "Gerät" }), userAgent || unknown],
      ],
      message: check,
      button: { label: say(SECURITY_BUTTON), url: `${normalizedAppUrl}/account` },
    }),
  })
}

const TWO_FACTOR_TEXTS: Record<"backoff" | "hard-lock" | "staff-unlock", Words<{ subject: string; body: string; advice: string }>> = {
  backoff: {
    en: {
      subject: "Several wrong 2FA codes for your account",
      body: "Someone entered several wrong two-factor codes for your VectoBeat account. After each further wrong code, new sign-ins are now paused for a while.",
      advice: "Was that not you? Then someone else has your Discord login. Change your Discord password and end unknown sessions in your account under “Security”.",
    },
    de: {
      subject: "Mehrere falsche 2FA-Codes für dein Konto",
      body: "Jemand hat für dein VectoBeat-Konto mehrere falsche Zwei-Faktor-Codes eingegeben. Nach jedem weiteren falschen Code sind neue Anmeldungen jetzt eine Zeit lang gesperrt.",
      advice: "Warst du das nicht? Dann kennt jemand deine Zugangsdaten für Discord. Ändere dein Discord-Passwort und beende unbekannte Sitzungen in deinem Konto unter „Sicherheit“.",
    },
  },
  "hard-lock": {
    en: {
      subject: "Signing in with a 2FA code is blocked",
      body: "There were 100 wrong two-factor codes in a row, so nobody can sign in to your VectoBeat account with a code right now. To unlock it, enter a valid code on a device that is still signed in, or write to our support.",
      advice: "Was that not you? Then someone else has your Discord login. Change your Discord password and end unknown sessions in your account under “Security”.",
    },
    de: {
      subject: "Anmeldung mit 2FA-Code ist gesperrt",
      body: "Es gab 100 falsche Zwei-Faktor-Codes in Folge. Deshalb kann sich gerade niemand mit einem Code in deinem VectoBeat-Konto anmelden. Zum Entsperren gibst du auf einem Gerät, das noch angemeldet ist, einen gültigen Code ein, oder du schreibst unserem Support.",
      advice: "Warst du das nicht? Dann kennt jemand deine Zugangsdaten für Discord. Ändere dein Discord-Passwort und beende unbekannte Sitzungen in deinem Konto unter „Sicherheit“.",
    },
  },
  "staff-unlock": {
    en: {
      subject: "Our support unlocked your 2FA sign-in",
      body: "Our support team lifted the two-factor lock of your VectoBeat account. You can sign in with a code again.",
      advice: "You did not ask for this? Then write to our support right away and change your Discord password.",
    },
    de: {
      subject: "Unser Support hat deine 2FA-Anmeldung entsperrt",
      body: "Unser Support hat die Zwei-Faktor-Sperre deines VectoBeat-Kontos aufgehoben. Du kannst dich wieder mit einem Code anmelden.",
      advice: "Du hast nicht darum gebeten? Dann schreib sofort unserem Support und ändere dein Discord-Passwort.",
    },
  },
}

/**
 * Two-factor alerts to the account owner (R7-1, R7-4): the backoff lock
 * started, the hard lock was reached, or staff lifted the locks.
 */
export const sendTwoFactorAlertEmail = async ({
  to,
  kind,
  language,
}: {
  to: string
  kind: "backoff" | "hard-lock" | "staff-unlock"
  language: UiLanguage
}) => {
  const say = speaker(language)
  const texts = say(TWO_FACTOR_TEXTS[kind])
  return sendNotificationEmail({
    about: "needed",
    to,
    subject: texts.subject,
    preview: texts.body,
    html: renderMarkdownEmail({
      language,
      title: texts.subject,
      markdown: `${texts.body}\n\n${texts.advice}`,
      button:
        kind === "staff-unlock"
          ? { label: say({ en: "Write to support", de: "Support schreiben" }), url: `${normalizedAppUrl}/support-desk` }
          : { label: say(SECURITY_BUTTON), url: `${normalizedAppUrl}/account` },
    }),
  })
}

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

const NOTIFICATION_LABELS: Record<string, Words> = {
  maintenanceAlerts: { en: "Maintenance alerts", de: "Wartungshinweise" },
  downtimeAlerts: { en: "Downtime alerts", de: "Hinweise bei Ausfällen" },
  releaseNotes: { en: "Release notes", de: "Neuerungen" },
  securityNotifications: { en: "Security alerts", de: "Sicherheitshinweise" },
  betaProgram: { en: "Beta program", de: "Beta-Programm" },
  communityEvents: { en: "Community events", de: "Community-Events" },
}

/** The mail after someone changed which notifications they get. */
export const notificationSettingsMail = ({
  to,
  notifications,
  language,
}: {
  to: string
  notifications: Record<string, unknown>
  language: UiLanguage
}) => {
  const say = speaker(language)
  const title = say({ en: "Your notifications were changed", de: "Deine Benachrichtigungen wurden geändert" })
  return {
    about: "securityNotifications" as const,
    to,
    subject: title,
    preview: say({ en: "This is what we write to you about from now on.", de: "Darüber schreiben wir dir ab jetzt." }),
    html: renderDetailsEmail({
      language,
      title,
      intro: say({ en: "This is what we write to you about from now on:", de: "Darüber schreiben wir dir ab jetzt:" }),
      rows: Object.entries(NOTIFICATION_LABELS)
        .filter(([key]) => key in notifications)
        .map(([key, label]) => [say(label), notifications[key] ? say({ en: "On", de: "An" }) : say({ en: "Off", de: "Aus" })]),
      message: say({
        en: "That was not you? Then change your Discord password and write to our support.",
        de: "Das warst du nicht? Dann ändere dein Discord-Passwort und schreib unserem Support.",
      }),
      button: { label: say(SECURITY_BUTTON), url: `${normalizedAppUrl}/account` },
    }),
  }
}

export type ApiTokenMailEvent = "expired" | "revoked" | "enable" | "disable" | "mark_leak" | "clear_leak"

/** Mails about an API token of the Control Panel. `label` is the name its owner gave it. */
export const apiTokenMail = ({ event, label, language }: { event: ApiTokenMailEvent; label: string; language: UiLanguage }) => {
  const say = speaker(language)
  const name = md(label)
  const texts: Record<ApiTokenMailEvent, Words<{ subject: string; body: string }>> = {
    expired: {
      en: { subject: "An API token has expired", body: `The API token **${name}** has reached its end date and no longer works. If you still need it, create a new one.` },
      de: { subject: "Ein API-Schlüssel ist abgelaufen", body: `Der API-Schlüssel **${name}** hat sein Enddatum erreicht und funktioniert nicht mehr. Brauchst du ihn noch, leg einen neuen an.` },
    },
    revoked: {
      en: { subject: "An API token was deleted", body: `The API token **${name}** was deleted. Programs that use it no longer have access.` },
      de: { subject: "Ein API-Schlüssel wurde gelöscht", body: `Der API-Schlüssel **${name}** wurde gelöscht. Programme, die ihn nutzen, haben keinen Zugriff mehr.` },
    },
    enable: {
      en: { subject: "An API token was turned on", body: `The API token **${name}** works again.` },
      de: { subject: "Ein API-Schlüssel wurde eingeschaltet", body: `Der API-Schlüssel **${name}** funktioniert wieder.` },
    },
    disable: {
      en: { subject: "An API token was turned off", body: `The API token **${name}** was turned off. Programs that use it have no access until you turn it on again.` },
      de: { subject: "Ein API-Schlüssel wurde ausgeschaltet", body: `Der API-Schlüssel **${name}** wurde ausgeschaltet. Programme, die ihn nutzen, haben keinen Zugriff, bis du ihn wieder einschaltest.` },
    },
    mark_leak: {
      en: { subject: "An API token was reported as leaked", body: `The API token **${name}** was reported as leaked, so we turned it off. Create a new one and delete the old one.` },
      de: { subject: "Ein API-Schlüssel wurde als öffentlich gemeldet", body: `Der API-Schlüssel **${name}** wurde als öffentlich bekannt gemeldet. Deshalb haben wir ihn ausgeschaltet. Leg einen neuen an und lösch den alten.` },
    },
    clear_leak: {
      en: { subject: "The leak report for an API token was withdrawn", body: `The API token **${name}** is no longer marked as leaked. It stays off until you turn it on.` },
      de: { subject: "Die Meldung zu einem API-Schlüssel wurde zurückgenommen", body: `Der API-Schlüssel **${name}** gilt nicht mehr als öffentlich bekannt. Er bleibt aus, bis du ihn einschaltest.` },
    },
  }
  const { subject, body } = say(texts[event])
  return {
    subject,
    preview: subject,
    html: renderMarkdownEmail({
      language,
      title: subject,
      markdown: body,
      button: { label: say({ en: "Open the Control Panel", de: "Control Panel öffnen" }), url: `${normalizedAppUrl}/control-panel` },
    }),
  }
}

const summarizeMarkdown = (markdown: string) =>
  markdown
    .replace(/```[\s\S]*?```/g, "")
    .replace(/[_>*`#-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140)

/** Subject and text are written by staff; only the frame follows the language of the subscriber. */
export const sendNewsletterEmail = async ({
  to,
  subject,
  markdown,
  sample = false,
  unsubscribeToken,
  language,
  topic = "releaseNotes",
  askedAt,
}: {
  to: string
  subject: string
  markdown: string
  sample?: boolean
  /** Which switch in the account it belongs to. */
  topic?: MailTopic
  /** When the reader confirmed the newsletter. */
  askedAt?: Date | null
  /** Required for subscriber mails; samples to staff have none. */
  unsubscribeToken?: string | null
  language: UiLanguage
}) => {
  const say = speaker(language)
  const unsubscribeLine = unsubscribeToken
    ? `[${say({ en: "Unsubscribe", de: "Abmelden" })}](${newsletterUnsubscribeUrl(unsubscribeToken)})`
    : say({ en: "Subscribers find their personal link to unsubscribe here.", de: "Hier steht bei Abonnenten der persönliche Link zum Abmelden." })
  const html = renderMarkdownEmail({
    language,
    title: subject,
    intro: sample ? say({ en: "This is a sample. Subscribers get the same mail.", de: "Das ist eine Probe. Abonnenten bekommen dieselbe Mail." }) : undefined,
    markdown: `${markdown}\n\n---\n\n${unsubscribeLine}\n`,
    footer: say({
      en: "You get this mail because you confirmed the VectoBeat newsletter.",
      de: "Du bekommst diese Mail, weil du den VectoBeat-Newsletter bestätigt hast.",
    }),
  })

  return sendNotificationEmail({
    about: sample ? "needed" : topic,
    askedAt,
    to,
    subject: sample ? say({ en: `Sample: ${subject}`, de: `Probe: ${subject}` }) : subject,
    preview: summarizeMarkdown(markdown),
    html,
    ...(unsubscribeToken
      ? {
          headers: {
            "List-Unsubscribe": `<${newsletterOneClickUrl(unsubscribeToken)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }
      : {}),
  })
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

type NewArticle = { slug: string; title: string; excerpt: string }

/** Once a week: what is new in the blog, in the language of each reader. Returns the German subject for the log. */
export const sendWeeklyArticles = async (articles: { en: NewArticle[]; de: NewArticle[] }) => {
  const mail = (language: UiLanguage) => {
    const say = speaker(language)
    const list = language === "de" ? articles.de : articles.en
    const [{ title }, ...more] = list
    return {
      subject: more.length
        ? say({ en: `New on the blog: ${title}, and ${more.length} more`, de: `Neu im Blog: ${title} und ${more.length} mehr` })
        : say({ en: `New on the blog: ${title}`, de: `Neu im Blog: ${title}` }),
      markdown: list.map((article) => `**[${md(article.title)}](${normalizedAppUrl}/blog/${encodeURIComponent(article.slug)})**\n\n${md(article.excerpt)}`).join("\n\n"),
    }
  }
  const subscribers = await listConfirmedNewsletterSubscribers()
  let delivered = 0
  for (const subscriber of subscribers) {
    const language = await recipientLanguage({ email: subscriber.email })
    const result = await sendNewsletterEmail({ to: subscriber.email, ...mail(language), unsubscribeToken: subscriber.unsubscribeToken, askedAt: subscriber.confirmedAt, language })
    if (result.delivered) delivered++
  }
  return { subject: mail("de").subject, delivered, targeted: subscribers.length }
}
