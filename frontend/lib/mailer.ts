import nodemailer from "nodemailer"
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
  to: string
  subject: string
  preview?: string
  /** Plain-text part; without it the preview line is sent as text. */
  text?: string
  html: string
  from?: string
  /** Extra mail headers, e.g. List-Unsubscribe for newsletters. */
  headers?: Record<string, string>
  /** Text attachments, e.g. terms and withdrawal notice with the contract confirmation (§ 312f BGB). */
  attachments?: Array<{ filename: string; content: string; contentType?: string }>
}

export const sendNotificationEmail = async (payload: NotificationEmailPayload) => {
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
      ...(payload.attachments?.length ? { attachments: payload.attachments } : {}),
    })

    return { delivered: true }
  } catch (error) {
    logError("Failed to send notification email", error)
    return { delivered: false, reason: (error as Error).message }
  }
}
