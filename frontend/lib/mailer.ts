import nodemailer from "nodemailer"
import { mailAllowed, type MailReason } from "./mail-consent"
import { settingsEnv, type Env } from "./settings"
import { logError } from "./utils/error-handling"

const setupOf = (env: Env) => {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass } = env
  return host && user && pass ? { host, port: Number(env.SMTP_PORT) || 587, secure: env.SMTP_SECURE === "true", auth: { user, pass } } : null
}
const senderOf = (env: Env) => env.SMTP_FROM || "VectoBeat <support@uplytech.de>"

// Made again when the settings change (lib/settings).
let made: { setup: string; transporter: ReturnType<typeof nodemailer.createTransport> } | null = null
const transporterNow = () => {
  const setup = setupOf(settingsEnv())
  if (!setup) return null
  const text = JSON.stringify(setup)
  if (made?.setup !== text) made = { setup: text, transporter: nodemailer.createTransport(setup) }
  return made.transporter
}

/** One mail with values that do not count yet. Throws what went wrong. */
export const deliverMail = async (env: Env, mail: { to: string; subject: string; text: string; html: string }) => {
  const setup = setupOf(env)
  if (!setup) throw new Error("no mail server")
  await nodemailer.createTransport({ ...setup, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12_000 }).sendMail({ from: senderOf(env), ...mail })
}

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
  const transporter = transporterNow()
  if (!transporter) {
    return { delivered: false, reason: "Transport unavailable" }
  }

  try {
    await transporter.sendMail({
      from: payload.from || senderOf(settingsEnv()),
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
