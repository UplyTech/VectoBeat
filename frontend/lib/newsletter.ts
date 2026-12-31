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
import { pick, type Words } from "./i18n/translate"
import type { UiLanguage } from "./ui-language-detect"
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

const sendConfirmationMail = async (to: string, token: string, language: UiLanguage) => {
  const say = <T,>(words: Words<T>) => pick(words, language)
  const link = newsletterConfirmUrl(token)
  const days = RETENTION.unconfirmedNewsletterDays
  return sendNotificationEmail({
    about: "needed",
    to,
    subject: say({ en: "Please confirm your newsletter sign-up", de: "Bitte bestätige deine Newsletter-Anmeldung" }),
    preview: say({ en: `Confirm here: ${link}`, de: `Hier bestätigen: ${link}` }),
    html: renderMarkdownEmail({
      language,
      title: say({ en: "One click, then you are in", de: "Ein Klick, dann bist du dabei" }),
      markdown: `${say({
        en: `Someone signed up **${md(to)}** for the VectoBeat newsletter. If that was you, please confirm it.`,
        de: `Jemand hat **${md(to)}** für den VectoBeat-Newsletter angemeldet. Wenn du das warst, bestätige es bitte.`,
      })}

${say({
  en: `That was not you? Then you can ignore this mail. Without your confirmation we send no newsletter and delete the address after ${days} days.`,
  de: `Das warst du nicht? Dann kannst du diese Mail ignorieren. Ohne deine Bestätigung schicken wir keinen Newsletter und löschen die Adresse nach ${days} Tagen.`,
})}

${say({ en: "The button does not work? Then open this link:", de: "Der Knopf geht nicht? Dann öffne diesen Link:" })}
${link}
`,
      button: { label: say({ en: "Confirm sign-up", de: "Anmeldung bestätigen" }), url: link },
      footer: say({ en: "VectoBeat is a project of UplyTech.", de: "VectoBeat ist ein Projekt von UplyTech." }),
    }),
  })
}

/**
 * Creates or refreshes a pending sign-up and sends the confirmation mail.
 * The caller answers the same in every case, so the response does not reveal
 * whether an address is already subscribed.
 */
export const requestNewsletterSubscription = async (email: string, name: string | null, language: UiLanguage, now = new Date()) => {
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
    const result = await sendConfirmationMail(email, token, language)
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
      select: { email: true, name: true, unsubscribeToken: true, confirmedAt: true },
      orderBy: { subscribedAt: "asc" },
    })
    return rows.map((row) => ({ email: row.email, name: row.name, unsubscribeToken: row.unsubscribeToken as string, confirmedAt: row.confirmedAt }))
  } catch (error) {
    logError("[VectoBeat] Failed to load confirmed newsletter subscribers:", error)
    return []
  }
}
