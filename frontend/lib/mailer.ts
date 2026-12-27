import nodemailer from "nodemailer"
import { mailAllowed, type MailReason } from "./mail-consent"
import { logError } from "./utils/error-handling"

const smtpHost = process.env.SMTP_HOST
const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587
const smtpSecure = process.env.SMTP_SECURE === "true"
const smtpUser = process.env.SMTP_USER
const smtpPass = process.env.SMTP_PASS
const smtpFrom = process.env.SMTP_FROM || "VectoBeat <support@uplytech.de>"

const canSendMail = Boolean(smtpHost && smtpUser && smtpPass)

const transporter = canSendMail
  ? nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  })
  : null

export interface NotificationEmailPayload {
  /** Why the mail is sent. A topic is checked against the switches in the account of the reader. */
  about: MailReason
  /** Newsletter: when the reader confirmed the sign-up. */
  askedAt?: Date | null
  to: string
  subject: string
  preview?: string
  /** Plain-text part; without it the preview line is sent as text. */
  text?: string
  html: string
  from?: string
  /** Extra mail headers, e.g. List-Unsubscribe for newsletters. */
  headers?: Record<string, string>
  /** For a conversation by mail: own Message-ID and the IDs of the mails before it. */
  thread?: { messageId: string; inReplyTo?: string | null; references?: string[] }
  replyTo?: string
  /** Text attachments, e.g. terms and withdrawal notice with the contract confirmation (§ 312f BGB). */
  attachments?: Array<{ filename: string; content: string; contentType?: string }>
}

export const sendNotificationEmail = async (payload: NotificationEmailPayload) => {
  // First of all, also without a mail server, so that a refusal is never hidden.
  if (payload.about !== "needed" && payload.about !== "asked" && !(await mailAllowed(payload.to, payload.about, { askedAt: payload.askedAt }))) {
    return { delivered: false, reason: "opted_out" }
  }
  if (!transporter) {
    return { delivered: false, reason: "Transport unavailable" }
  }

  try {
    await transporter.sendMail({
      from: payload.from || smtpFrom,
      to: payload.to,
      subject: payload.subject,
      text: payload.text || payload.preview || "",
      html: payload.html,
      ...(payload.headers ? { headers: payload.headers } : {}),
      ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
      ...(payload.thread
        ? {
            messageId: payload.thread.messageId,
            ...(payload.thread.inReplyTo ? { inReplyTo: payload.thread.inReplyTo } : {}),
            ...(payload.thread.references?.length ? { references: payload.thread.references } : {}),
          }
        : {}),
      ...(payload.attachments?.length ? { attachments: payload.attachments } : {}),
    })

    return { delivered: true }
  } catch (error) {
    logError("Failed to send notification email", error)
    return { delivered: false, reason: (error as Error).message }
  }
}
