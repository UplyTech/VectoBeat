import type Stripe from "stripe"
import { PROVIDER, SUPPORT_EMAIL } from "./legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { sendNotificationEmail } from "./mailer"
import { getPrismaClient } from "./prisma"
import { logError } from "./utils/error-handling"
import { cancellationReference, hashConfirmToken } from "./contract-cancellation"
import type { CancellationLanguage } from "./contract-cancellation-copy"

/**
 * Step after the link "Kündigung zum Laufzeitende bestätigen" (owner decision
 * 19.11.2026). The link only opens a page with a button; this runs on the
 * POST of that button (mail scanners fetch links, automatic review). The
 * token is used once: the first POST sets confirmed_at atomically.
 *
 * Every active or trialing subscription whose Stripe customer email or
 * account email (user_contacts) matches the address of the declaration gets
 * cancel_at_period_end. A yearly plan with our follow-up schedule is released
 * first, Stripe does not allow the change while a schedule manages it. The
 * address and a different account address get the end date per plan. The
 * answer is the same whether something matched or not (no enumeration).
 */

export type ConfirmResult = { status: "done" } | { status: "invalid" } | { status: "gone" }

const CANCELLABLE = new Set(["active", "trialing"])
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/

export type ConfirmStripe = {
  customers: { list: (params: { email: string; limit: number }) => Promise<{ data: Array<{ id: string }> }> }
  subscriptions: {
    list: (params: { customer: string; status: "all"; limit: number }) => Promise<{ data: Stripe.Subscription[] }>
    update: (id: string, params: { cancel_at_period_end: true }) => Promise<unknown>
  }
  subscriptionSchedules: { release: (id: string) => Promise<unknown> }
}

type Deps = {
  db?: Record<string, any> | null
  stripe?: ConfirmStripe
  send?: typeof sendNotificationEmail
  now?: Date
}

type Ended = { subscriptionId: string; plan: string; endsAt: Date | null }

const idOf = (value: unknown) =>
  typeof value === "string" ? value : value && typeof value === "object" && "id" in value ? String((value as { id: unknown }).id) : ""

/** Period end: on the item since API 2025-03 (clover), on the subscription before. */
const periodEnd = (subscription: Stripe.Subscription) => {
  const raw =
    (subscription.items?.data?.[0] as { current_period_end?: number } | undefined)?.current_period_end ??
    (subscription as unknown as { current_period_end?: number }).current_period_end
  return typeof raw === "number" ? new Date(raw * 1000) : null
}

/** Plan name from our own metadata only (never server names typed by users). */
const planOf = (subscription: Stripe.Subscription) =>
  String(subscription.metadata?.tierName || subscription.metadata?.tierId || subscription.metadata?.tier || "VectoBeat")

const formatDay = (date: Date | null, language: CancellationLanguage) =>
  date
    ? new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(date)
    : language === "de"
      ? "Ende der laufenden Abrechnungsperiode"
      : "end of the current billing period"

export const endConfirmationMail = (reference: string, ended: Ended[], language: CancellationLanguage) => {
  const de = language === "de"
  const body = (esc: (value: string) => string) => {
    const list = ended.map((entry) => `- ${esc(entry.plan)}: ${de ? "endet am" : "ends on"} ${esc(formatDay(entry.endsAt, language))}`).join("\n")
    if (de) {
      return ended.length
        ? `Hallo,\n\ndu hast deine Kündigung (Referenz ${esc(reference)}) bestätigt. Diese Abos enden zum Ende der Laufzeit:\n\n${list}\n\nBis dahin kannst du sie weiter nutzen. Danach wird nichts mehr abgebucht.\n\nWarst du das nicht? Dann antworte bitte an ${esc(SUPPORT_EMAIL)}.\n\n${esc(PROVIDER.tradeName)}`
        : `Hallo,\n\ndu hast deine Kündigung (Referenz ${esc(reference)}) bestätigt. Zu dieser E-Mail-Adresse haben wir kein laufendes Abo automatisch gefunden. Deine Kündigung ist trotzdem eingegangen: Unser Support ordnet sie deinem Vertrag zu und schreibt dir das Enddatum.\n\n${esc(PROVIDER.tradeName)}, ${esc(SUPPORT_EMAIL)}`
    }
    return ended.length
      ? `Hello,\n\nyou confirmed your cancellation (reference ${esc(reference)}). These subscriptions end at the end of the term:\n\n${list}\n\nYou can keep using them until then. Nothing is charged afterwards.\n\nWas this not you? Then please reply to ${esc(SUPPORT_EMAIL)}.\n\n${esc(PROVIDER.tradeName)}`
      : `Hello,\n\nyou confirmed your cancellation (reference ${esc(reference)}). We found no running subscription for this email address automatically. Your cancellation has still been received: our support matches it to your contract and writes to you with the end date.\n\n${esc(PROVIDER.tradeName)}, ${esc(SUPPORT_EMAIL)}`
  }
  const subject = de ? `Kündigung bestätigt: ${reference}` : `Cancellation confirmed: ${reference}`
  return {
    subject,
    text: body((value) => value),
    html: renderMarkdownEmail({
      title: de ? "Kündigung bestätigt" : "Cancellation confirmed",
      intro: de ? "Bestätigung des Vertragsendes" : "Confirmation of the end of the contract",
      markdown: body(md),
    }),
  }
}

/** Checks the token without using it: valid, unknown (invalid) or used/expired (gone). */
const findByToken = async (db: Record<string, any>, token: unknown, now: Date) => {
  if (typeof token !== "string" || !TOKEN_FORMAT.test(token)) return { state: "invalid" as const }
  const row = await db.contractCancellation.findFirst({ where: { confirmTokenHash: hashConfirmToken(token) } })
  if (!row) return { state: "invalid" as const }
  if (row.confirmedAt || !row.confirmTokenExpiresAt || new Date(row.confirmTokenExpiresAt).getTime() <= now.getTime()) {
    return { state: "gone" as const }
  }
  return { state: "valid" as const, row }
}

/** Stripe customers by email plus customers linked to accounts with that email. */
const customersFor = async (email: string, db: Record<string, any>, stripe: ConfirmStripe) => {
  const ids = new Set<string>()
  const byStripe = await stripe.customers.list({ email, limit: 100 })
  for (const customer of byStripe.data) ids.add(customer.id)
  const contacts: Array<{ discordId?: string; stripeCustomerId?: string | null }> = await db.userContact.findMany({ where: { email } })
  for (const contact of contacts) if (contact.stripeCustomerId) ids.add(contact.stripeCustomerId)
  const discordIds = contacts.map((contact) => contact.discordId).filter(Boolean)
  if (discordIds.length) {
    const rows: Array<{ stripeCustomerId?: string | null }> = await db.subscription.findMany({ where: { discordId: { in: discordIds } } })
    for (const row of rows) if (row.stripeCustomerId) ids.add(row.stripeCustomerId)
  }
  return [...ids]
}

export const confirmCancellation = async (token: unknown, deps: Deps = {}): Promise<ConfirmResult> => {
  const db = deps.db === undefined ? (getPrismaClient() as unknown as Record<string, any> | null) : deps.db
  if (!db) throw new Error("Database unavailable")
  const now = deps.now ?? new Date()
  const found = await findByToken(db, token, now)
  if (found.state !== "valid") return { status: found.state }
  const row = found.row
  // Once only: the first request sets confirmed_at.
  const claimed = await db.contractCancellation.updateMany({ where: { id: row.id, confirmedAt: null }, data: { confirmedAt: now } })
  if (claimed.count !== 1) return { status: "gone" }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const stripe: ConfirmStripe = deps.stripe ?? (require("./stripe") as typeof import("./stripe")).stripe
  const send = deps.send ?? sendNotificationEmail
  const email = String(row.email).toLowerCase()
  const language: CancellationLanguage = row.language === "en" ? "en" : "de"
  const reference = cancellationReference(row.id)

  let customers: string[]
  try {
    customers = await customersFor(email, db, stripe)
  } catch (error) {
    // Nothing changed yet: free the link again so the customer can retry.
    await db.contractCancellation.updateMany({ where: { id: row.id }, data: { confirmedAt: null } })
    throw error
  }

  const ended: Ended[] = []
  const failed: string[] = []
  const accountAddresses = new Set<string>()
  for (const customer of customers) {
    try {
      const contact = await db.userContact.findFirst({ where: { stripeCustomerId: customer } })
      if (contact?.email) accountAddresses.add(String(contact.email).toLowerCase())
      const subscriptions = await stripe.subscriptions.list({ customer, status: "all", limit: 100 })
      for (const subscription of subscriptions.data) {
        if (!CANCELLABLE.has(subscription.status)) continue
        try {
          const schedule = idOf(subscription.schedule)
          if (schedule) await stripe.subscriptionSchedules.release(schedule)
          if (!subscription.cancel_at_period_end) await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: true })
          ended.push({ subscriptionId: subscription.id, plan: planOf(subscription), endsAt: periodEnd(subscription) })
        } catch (error) {
          failed.push(subscription.id)
          logError("[VectoBeat] Could not cancel a subscription after confirmation:", error)
        }
      }
    } catch (error) {
      failed.push(customer)
      logError("[VectoBeat] Could not list subscriptions after confirmation:", error)
    }
  }

  try {
    await db.contractCancellation.update({ where: { id: row.id }, data: { cancelledSubscriptions: ended.length } })
  } catch (error) {
    logError("[VectoBeat] Could not store the confirmation result:", error)
  }

  const mail = endConfirmationMail(reference, ended, language)
  accountAddresses.delete(email)
  for (const to of [email, ...accountAddresses]) {
    await send({ to, subject: mail.subject, html: mail.html, text: mail.text, preview: mail.subject })
  }
  await send({
    to: SUPPORT_EMAIL,
    subject: `Kündigung bestätigt: ${reference}`,
    html: renderMarkdownEmail({
      title: "Kündigung per Link bestätigt",
      intro: `Referenz ${reference}`,
      markdown: [
        `- **Automatisch beendet:** ${ended.length ? ended.map((entry) => md(entry.subscriptionId)).join(", ") : "keins"}`,
        `- **Fehlgeschlagen:** ${failed.length ? failed.map((id) => md(id)).join(", ") : "nichts"}`,
        "",
        ended.length && !failed.length
          ? "Nichts weiter zu tun."
          : "Bitte nach docs/operations.md, Abschnitt „Kündigungen über den Kündigungsbutton“, prüfen.",
      ].join("\n"),
    }),
  })
  return { status: "done" }
}
