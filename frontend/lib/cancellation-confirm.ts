import type Stripe from "stripe"
import { PROVIDER, SUPPORT_EMAIL } from "./legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { sendNotificationEmail } from "./mailer"
import { getPrismaClient } from "./prisma"
import { logError } from "./utils/error-handling"
import { cancellationReference, hashConfirmToken } from "./contract-cancellation"
import type { CancellationLanguage } from "./contract-cancellation-copy"
import { FOLLOW_UP_MARKER } from "./yearly-follow-up"
import { alarm } from "./team/alarm"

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

/** mail: whether the mail with the end date reached the customer (N2); "pending" means support was told. */
export type ConfirmResult = { status: "done"; mail: "sent" | "pending" } | { status: "invalid" } | { status: "gone" }

const SEND_ATTEMPTS = 3

/** N2: the mailer reports failures as { delivered: false }; try again before giving up. */
const sendWithRetry = async (send: typeof sendNotificationEmail, mail: Parameters<typeof sendNotificationEmail>[0]) => {
  for (let attempt = 1; attempt <= SEND_ATTEMPTS; attempt += 1) {
    const result = await send(mail).catch((error: unknown) => ({ delivered: false, reason: (error as Error)?.message }))
    if (result?.delivered) return true
  }
  return false
}

const CANCELLABLE = new Set(["active", "trialing"])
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
      language,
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
const customersFor = async (email: string, db: Record<string, any>, stripe: ConfirmStripe) => {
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
  let skipped: string[]
  try {
    ;({ ids: customers, skipped } = await customersFor(email, db, stripe))
  } catch (error) {
    // Nothing changed yet: free the link again so the customer can retry.
    await db.contractCancellation.updateMany({ where: { id: row.id }, data: { confirmedAt: null } })
    throw error
  }

  const ended: Ended[] = []
  const failed: string[] = [...skipped]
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
          if (schedule) {
            // N3: release only our own follow-up schedule (yearly plan to
            // monthly); a foreign one (e.g. set up by support) stays and the
            // case goes to support, nothing is cancelled automatically.
            const expanded = typeof subscription.schedule === "object" ? (subscription.schedule as { metadata?: Record<string, string> | null }) : null
            const metadata = expanded?.metadata ?? (await stripe.subscriptionSchedules.retrieve(schedule)).metadata
            if (metadata?.followUp !== FOLLOW_UP_MARKER) {
              failed.push(`${subscription.id} (fremder Schedule ${schedule}, nicht gekündigt)`)
              continue
            }
            await stripe.subscriptionSchedules.release(schedule)
          }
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

  if (failed.length) void alarm("cancellation", { key: reference })
  const mail = endConfirmationMail(reference, ended, language)
  accountAddresses.delete(email)
  // N2: the end date in text form must arrive; check the result and retry.
  const delivered = await sendWithRetry(send, { about: "needed", to: email, subject: mail.subject, html: mail.html, text: mail.text, preview: mail.subject })
  if (delivered) {
    try {
      await db.contractCancellation.update({ where: { id: row.id }, data: { endMailSentAt: new Date() } })
    } catch (error) {
      logError("[VectoBeat] Could not mark the end-date mail:", error)
    }
  } else {
    logError("[VectoBeat] End-date mail after cancellation confirmation not delivered; support is told", null)
  }
  for (const to of accountAddresses) {
    await sendWithRetry(send, { about: "needed", to, subject: mail.subject, html: mail.html, text: mail.text, preview: mail.subject })
  }
  const supportDelivered = await sendWithRetry(send, {
    about: "needed",
    to: SUPPORT_EMAIL,
    subject: `${delivered ? "" : "Mail fehlt! "}Kündigung bestätigt: ${reference}`,
    html: renderMarkdownEmail({
      language: "de",
      title: "Kündigung per Link bestätigt",
      intro: `Referenz ${reference}`,
      markdown: [
        `- **Automatisch beendet:** ${ended.length ? ended.map((entry) => md(entry.subscriptionId)).join(", ") : "keins"}`,
        `- **Fehlgeschlagen:** ${failed.length ? failed.map((id) => md(id)).join(", ") : "nichts"}`,
        `- **Mail mit Enddatum an den Kunden:** ${delivered ? "zugestellt" : "NICHT zugestellt, bitte den Text unten an die Adresse aus contract_cancellations nachsenden"}`,
        "",
        ended.length && !failed.length && delivered
          ? "Nichts weiter zu tun."
          : "Bitte nach docs/operations.md, Abschnitt „Kündigungen über den Kündigungsbutton“, prüfen.",
        ...(delivered ? [] : ["", "Text der fehlenden Mail:", "", md(mail.text)]),
      ].join("\n"),
    }),
  })
  if (!supportDelivered) logError(`[VectoBeat] Support mail for confirmed cancellation ${reference} not delivered`, null)
  return { status: "done", mail: delivered ? "sent" : "pending" }
}
