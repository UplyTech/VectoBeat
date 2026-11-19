/**
 * Newsletter with double opt-in (§ 7 Abs. 2 Nr. 2 UWG, Art. 7 Abs. 1 DSGVO):
 * a sign-up stays pending until the link in the confirmation mail is used.
 * Only confirmed addresses get newsletters; every newsletter carries a
 * personal unsubscribe link. Unconfirmed sign-ups are deleted after 30 days
 * by lib/retention.ts.
 *
 * Tokens: the confirmation token is stored only as a SHA-256 hash. The
 * unsubscribe token is stored as is, because every newsletter has to put it
 * into a link; it allows nothing but deleting that one address.
 */
import crypto from "crypto"
import { getPrismaClient } from "./prisma"
import { sendNotificationEmail } from "./mailer"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { logError } from "./utils/error-handling"
import { RETENTION } from "./retention"

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
const normalizedAppUrl = appUrl.replace(/\/$/, "")

/** Do not send a second confirmation mail to the same address within this time. */
const RESEND_PAUSE_MS = 10 * 60 * 1000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const newToken = () => crypto.randomBytes(32).toString("base64url")
const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex")
const isToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value)

export const normalizeNewsletterEmail = (value: unknown) => {
  if (typeof value !== "string") return null
  const email = value.trim().toLowerCase()
  if (email.length > 190 || !EMAIL_PATTERN.test(email)) return null
  return email
}

export const newsletterConfirmUrl = (token: string) =>
  `${normalizedAppUrl}/newsletter?action=confirm&token=${encodeURIComponent(token)}`
export const newsletterUnsubscribeUrl = (token: string) =>
  `${normalizedAppUrl}/newsletter?action=unsubscribe&token=${encodeURIComponent(token)}`
/** Target of the List-Unsubscribe header (RFC 8058 one-click POST). */
export const newsletterOneClickUrl = (token: string) =>
  `${normalizedAppUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`

const sendConfirmationMail = async (to: string, token: string) => {
  const link = newsletterConfirmUrl(token)
  const html = renderMarkdownEmail({
    title: "Confirm your VectoBeat newsletter / Newsletter bestätigen",
    markdown: `
Someone (hopefully you) signed up **${md(to)}** for the VectoBeat newsletter. Confirm with this link:

${link}

Jemand (hoffentlich du) hat **${md(to)}** für den VectoBeat-Newsletter eingetragen. Bestätige mit dem Link oben.

If this was not you, ignore this mail: without confirmation we send nothing and delete the address after ${RETENTION.unconfirmedNewsletterDays} days.
Warst du das nicht, ignoriere die Mail: Ohne Bestätigung senden wir nichts und löschen die Adresse nach ${RETENTION.unconfirmedNewsletterDays} Tagen.
`,
    footer: "VectoBeat is a project of UplyTech. VectoBeat ist ein Projekt von UplyTech.",
  })
  return sendNotificationEmail({
    to,
    subject: "Confirm your VectoBeat newsletter sign-up",
    preview: `Confirm: ${link}`,
    html,
  })
}

/**
 * Creates or refreshes a pending sign-up and sends the confirmation mail.
 * The caller answers the same in every case, so the response does not reveal
 * whether an address is already subscribed.
 */
export const requestNewsletterSubscription = async (email: string, name?: string | null, now = new Date()) => {
  try {
    const db = getPrismaClient()
    if (!db) return { status: "unavailable" as const }
    const existing = await db.newsletterSubscriber.findUnique({ where: { email } })
    if (existing?.confirmedAt) return { status: "already-confirmed" as const }
    if (existing?.confirmationSentAt && now.getTime() - existing.confirmationSentAt.getTime() < RESEND_PAUSE_MS) {
      return { status: "recently-sent" as const }
    }
    const token = newToken()
    const data = {
      name: name?.trim().slice(0, 120) || null,
      confirmTokenHash: hashToken(token),
      confirmationSentAt: now,
      unsubscribeToken: existing?.unsubscribeToken ?? newToken(),
    }
    if (existing) {
      await db.newsletterSubscriber.update({ where: { id: existing.id }, data })
    } else {
      await db.newsletterSubscriber.create({ data: { email, ...data } })
    }
    const result = await sendConfirmationMail(email, token)
    return { status: result.delivered ? ("sent" as const) : ("mail-failed" as const) }
  } catch (error) {
    logError("[VectoBeat] Newsletter sign-up failed:", error)
    return { status: "error" as const }
  }
}

export const confirmNewsletterSubscription = async (token: unknown, now = new Date()) => {
  if (!isToken(token)) return false
  try {
    const db = getPrismaClient()
    if (!db) return false
    const row = await db.newsletterSubscriber.findFirst({ where: { confirmTokenHash: hashToken(token), confirmedAt: null } })
    if (!row?.confirmationSentAt) return false
    const expiresAt = row.confirmationSentAt.getTime() + RETENTION.unconfirmedNewsletterDays * 86_400_000
    if (now.getTime() > expiresAt) return false
    await db.newsletterSubscriber.update({ where: { id: row.id }, data: { confirmedAt: now, confirmTokenHash: null } })
    return true
  } catch (error) {
    logError("[VectoBeat] Newsletter confirmation failed:", error)
    return false
  }
}

/** Deletes the address; nothing about it stays in the subscriber table. */
export const unsubscribeNewsletter = async (token: unknown) => {
  if (!isToken(token)) return false
  try {
    const db = getPrismaClient()
    if (!db) return false
    const result = await db.newsletterSubscriber.deleteMany({ where: { unsubscribeToken: token } })
    return result.count > 0
  } catch (error) {
    logError("[VectoBeat] Newsletter unsubscribe failed:", error)
    return false
  }
}

export const listConfirmedNewsletterSubscribers = async () => {
  try {
    const db = getPrismaClient()
    if (!db) return []
    const rows = await db.newsletterSubscriber.findMany({
      where: { confirmedAt: { not: null }, unsubscribeToken: { not: null } },
      select: { email: true, name: true, unsubscribeToken: true },
      orderBy: { subscribedAt: "asc" },
    })
    return rows.map((row) => ({ email: row.email, name: row.name, unsubscribeToken: row.unsubscribeToken as string }))
  } catch (error) {
    logError("[VectoBeat] Failed to load confirmed newsletter subscribers:", error)
    return []
  }
}
