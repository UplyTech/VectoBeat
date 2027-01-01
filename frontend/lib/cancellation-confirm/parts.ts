/** Who is meant, and the mail that says the contract ends. */
import type Stripe from "stripe"
import { PROVIDER, SUPPORT_EMAIL } from "../legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "../email-templates"
import { sendNotificationEmail } from "../mailer"
import { hashConfirmToken } from "../contract-cancellation"
import type { CancellationLanguage } from "../contract-cancellation-copy"

const SEND_ATTEMPTS = 3

/** N2: the mailer reports failures as { delivered: false }; try again before giving up. */
export const sendWithRetry = async (send: typeof sendNotificationEmail, mail: Parameters<typeof sendNotificationEmail>[0]) => {
  for (let attempt = 1; attempt <= SEND_ATTEMPTS; attempt += 1) {
    const result = await send(mail).catch((error: unknown) => ({ delivered: false, reason: (error as Error)?.message }))
    if (result?.delivered) return true
  }
  return false
}

export const CANCELLABLE = new Set(["active", "trialing"])
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/

export type ConfirmStripe = {
  customers: {
    list: (params: { email: string; limit: number }) => Promise<{ data: Array<{ id: string; metadata?: Record<string, string> | null }> }>
  }
  subscriptions: {
    list: (params: { customer: string; status: "all"; limit: number }) => Promise<{ data: Stripe.Subscription[] }>
    update: (id: string, params: { cancel_at_period_end: true }) => Promise<unknown>
  }
  subscriptionSchedules: {
    retrieve: (id: string) => Promise<{ id: string; metadata?: Record<string, string> | null }>
    release: (id: string) => Promise<unknown>
  }
}

export type Deps = {
  db?: Record<string, any> | null
  stripe?: ConfirmStripe
  send?: typeof sendNotificationEmail
  now?: Date
}

export type Ended = { subscriptionId: string; plan: string; endsAt: Date | null }

export const idOf = (value: unknown) =>
  typeof value === "string" ? value : value && typeof value === "object" && "id" in value ? String((value as { id: unknown }).id) : ""

/** Plan name from our own metadata only (never server names typed by users). */
export const planOf = (subscription: Stripe.Subscription) =>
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
      language,
      title: de ? "Kündigung bestätigt" : "Cancellation confirmed",
      intro: de ? "Bestätigung des Vertragsendes" : "Confirmation of the end of the contract",
      markdown: body(md),
    }),
  }
}

/** Checks the token without using it: valid, unknown (invalid) or used/expired (gone). */
export const findByToken = async (db: Record<string, any>, token: unknown, now: Date) => {
  if (typeof token !== "string" || !TOKEN_FORMAT.test(token)) return { state: "invalid" as const }
  const row = await db.contractCancellation.findFirst({ where: { confirmTokenHash: hashConfirmToken(token) } })
  if (!row) return { state: "invalid" as const }
  if (row.confirmedAt || !row.confirmTokenExpiresAt || new Date(row.confirmTokenExpiresAt).getTime() <= now.getTime()) {
    return { state: "gone" as const }
  }
  return { state: "valid" as const, row }
}

/**
 * Stripe customers by email plus customers linked to accounts with that email.
 *
 * Review N5: the email of a Stripe customer may be unverified (old customers,
 * or changed in the portal). A Stripe customer found by email counts only if
 * it belongs to no account (no metadata.discordId, created before accounts
 * were linked) or if the account of its discordId has exactly this address,
 * which is the Discord-verified one (lib/stripe-customers.ts). Others are not
 * cancelled automatically but listed for support.
 */
export const customersFor = async (email: string, db: Record<string, any>, stripe: ConfirmStripe) => {
  const ids = new Set<string>()
  const skipped: string[] = []
  const byStripe = await stripe.customers.list({ email, limit: 100 })
  for (const customer of byStripe.data) {
    const owner = typeof customer.metadata?.discordId === "string" ? customer.metadata.discordId.trim() : ""
    if (!owner) {
      ids.add(customer.id)
      continue
    }
    const account = await db.userContact.findFirst({ where: { discordId: owner } })
    if (account?.email && String(account.email).toLowerCase() === email) ids.add(customer.id)
    else skipped.push(`${customer.id} (Stripe-E-Mail ist nicht die verifizierte Konto-Adresse, nicht gekündigt)`)
  }
  const contacts: Array<{ discordId?: string; stripeCustomerId?: string | null }> = await db.userContact.findMany({ where: { email } })
  for (const contact of contacts) if (contact.stripeCustomerId) ids.add(contact.stripeCustomerId)
  const discordIds = contacts.map((contact) => contact.discordId).filter(Boolean)
  if (discordIds.length) {
    const rows: Array<{ stripeCustomerId?: string | null }> = await db.subscription.findMany({ where: { discordId: { in: discordIds } } })
    for (const row of rows) if (row.stripeCustomerId) ids.add(row.stripeCustomerId)
  }
  return { ids: [...ids], skipped: skipped.filter((entry) => !ids.has(entry.split(" ")[0])) }
}
