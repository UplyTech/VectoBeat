import type Stripe from "stripe"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { terms } from "./legal/terms"
import { withdrawal } from "./legal/withdrawal"
import type { LegalDocument, LegalLanguage } from "./legal/types"
import { PROVIDER, SUPPORT_EMAIL } from "./legal/company"
import { sendNotificationEmail, type NotificationEmailPayload } from "./mailer"
import { getPrismaClient } from "./prisma"

/**
 * § 312f Abs. 2 BGB: after the contract is concluded the customer gets a
 * confirmation on a durable medium within a reasonable time, at the latest
 * before the service starts, with the content of the contract and the
 * information of Art. 246a EGBGB (here: terms and withdrawal notice). Sent
 * from the Stripe webhook after checkout.session.completed, once per
 * subscription (marker in the subscription metadata). The terms and the
 * withdrawal notice go along as text attachments in the version valid at the
 * time of the order.
 */

export const CONFIRMATION_MARKER = "contractConfirmationSentAt"

const SITE = "https://vectobeat.uplytech.de"

/** Legal document as plain text: links become "label (URL)", bold marks are dropped. */
export const legalPlainText = (doc: LegalDocument): string => {
  const inline = (text: string) =>
    text
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, href: string) => {
        const url = href.startsWith("/") ? `${SITE}${href}` : href.replace(/^mailto:/, "")
        return label === url || href.endsWith(label) ? label : `${label} (${url})`
      })
      .replace(/\*\*([^*]+)\*\*/g, "$1")
  const out: string[] = [doc.title, ...(doc.lead ? [inline(doc.lead)] : []), `Stand / Last updated: ${doc.updated}`, ""]
  for (const section of doc.sections) {
    out.push(section.title, "")
    for (const block of section.blocks) {
      if (block.type === "p") out.push(inline(block.text), "")
      else if (block.type === "ul") out.push(...block.items.map((item) => `- ${inline(item)}`), "")
      else out.push(block.head.join(" | "), ...block.rows.map((row) => row.map(inline).join(" | ")), "")
    }
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n"
}

export type OrderDetails = {
  language: LegalLanguage
  email: string
  name: string | null
  tierName: string
  billingCycle: "monthly" | "yearly"
  guildName: string | null
  amount: number | null
  currency: string
  orderedAt: Date
  ageConfirmedAt: string | null
  earlyStartConfirmedAt: string | null
}

const money = (amount: number, currency: string, language: LegalLanguage) =>
  new Intl.NumberFormat(language === "de" ? "de-DE" : "en-GB", { style: "currency", currency: currency.toUpperCase() }).format(amount)

const when = (value: Date | string, language: LegalLanguage) =>
  new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(value))

export const buildContractConfirmation = (order: OrderDetails): NotificationEmailPayload => {
  const de = order.language === "de"
  const cycle = de
    ? order.billingCycle === "yearly"
      ? "jährlich (Laufzeit 12 Monate, danach monatlich kündbar)"
      : "monatlich (Laufzeit 1 Monat, verlängert sich jeweils um 1 Monat)"
    : order.billingCycle === "yearly"
      ? "yearly (term 12 months, then cancellable monthly)"
      : "monthly (term 1 month, renews for 1 month at a time)"
  const rows: Array<[string, string]> = [
    [de ? "Plan" : "Plan", order.tierName],
    [de ? "Abrechnung" : "Billing", cycle],
    ...(order.guildName ? [[de ? "Server" : "Server", order.guildName] as [string, string]] : []),
    ...(order.amount != null
      ? [[de ? "Preis je Abrechnungszeitraum" : "Price per billing period", money(order.amount, order.currency, order.language)] as [string, string]]
      : []),
    [de ? "Bestellt am" : "Ordered on", when(order.orderedAt, order.language)],
    ...(order.ageConfirmedAt ? [[de ? "Volljährigkeit bestätigt" : "Age 18+ confirmed", when(order.ageConfirmedAt, order.language)] as [string, string]] : []),
    ...(order.earlyStartConfirmedAt
      ? [[de ? "Beginn vor Ablauf der Widerrufsfrist verlangt" : "Start before the end of the withdrawal period requested", when(order.earlyStartConfirmedAt, order.language)] as [string, string]]
      : []),
  ]
  // F11: the same body twice, as Markdown for the HTML part and as plain text.
  const body = (esc: (value: string) => string, bold: (value: string) => string) => {
    const list = rows.map(([label, value]) => `- ${bold(`${esc(label)}:`)} ${esc(value)}`).join("\n")
    const greeting = order.name ? `${de ? "Hallo" : "Hello"} ${esc(order.name)},` : de ? "Hallo," : "Hello,"
    return de
    ? `${greeting}\n\ndanke für deine Bestellung. Der Vertrag ist geschlossen. Das sind deine Bestelldaten:\n\n${list}\n\nIm Anhang findest du unsere AGB und die Widerrufsbelehrung mit dem Muster-Widerrufsformular in der Fassung, die bei deiner Bestellung galt. Bitte bewahre diese E-Mail auf.\n\nDu hast verlangt, dass wir vor Ablauf der Widerrufsfrist beginnen. Widerrufst du, schuldest du für die Zeit bis zum Widerruf anteiligen Wertersatz.\n\nKündigen kannst du jederzeit über „Verträge hier kündigen“ unten auf jeder Seite von vectobeat.uplytech.de.\n\n${esc(PROVIDER.tradeName)}, ${esc(SUPPORT_EMAIL)}`
    : `${greeting}\n\nthank you for your order. The contract is concluded. These are your order details:\n\n${list}\n\nAttached are our terms and the withdrawal notice with the model withdrawal form in the version valid at the time of your order. Please keep this email.\n\nYou requested that we start before the withdrawal period ends. If you withdraw, you owe pro-rata compensation for the time up to the withdrawal.\n\nYou can cancel at any time with "Cancel contracts here" at the bottom of every page of vectobeat.uplytech.de.\n\n${esc(PROVIDER.tradeName)}, ${esc(SUPPORT_EMAIL)}`
  }
  const markdown = body(md, (value) => `**${value}**`)
  const text = body(
    (value) => value,
    (value) => value,
  )
  const subject = de ? `Vertragsbestätigung: VectoBeat ${order.tierName}` : `Contract confirmation: VectoBeat ${order.tierName}`
  return {
    about: "needed",
    to: order.email,
    subject,
    preview: subject,
    text,
    html: renderMarkdownEmail({
      language: order.language,
      title: de ? "Deine Bestellung ist bestätigt" : "Your order is confirmed",
      intro: de ? "Vertragsbestätigung nach § 312f BGB" : "Contract confirmation (Section 312f BGB)",
      markdown,
    }),
    attachments: [
      {
        filename: de ? "VectoBeat-AGB.txt" : "VectoBeat-Terms.txt",
        content: legalPlainText(terms[order.language]),
        contentType: "text/plain; charset=utf-8",
      },
      {
        filename: de ? "VectoBeat-Widerrufsbelehrung.txt" : "VectoBeat-Withdrawal-notice.txt",
        content: legalPlainText(withdrawal[order.language]),
        contentType: "text/plain; charset=utf-8",
      },
    ],
  }
}

/** Order details from the completed checkout session and its subscription. */
export const orderFromCheckout = (session: Stripe.Checkout.Session, subscription: Stripe.Subscription): OrderDetails | null => {
  const email = session.customer_details?.email || session.customer_email
  if (!email) return null
  const meta = { ...(session.metadata ?? {}), ...(subscription.metadata ?? {}) }
  const item = subscription.items?.data?.[0]
  const unit = item?.price?.unit_amount
  return {
    language: String(session.locale || meta.locale || "de").toLowerCase().startsWith("de") ? "de" : "en",
    email,
    name: session.customer_details?.name || meta.customerName || null,
    tierName: meta.tierName || meta.tierId || "Plan",
    billingCycle: item?.price?.recurring?.interval === "year" || meta.billingCycle === "yearly" ? "yearly" : "monthly",
    guildName: meta.guildName || null,
    amount: typeof unit === "number" ? unit / 100 : null,
    currency: item?.price?.currency || session.currency || "eur",
    orderedAt: new Date((session.created ?? Date.now() / 1000) * 1000),
    ageConfirmedAt: meta.ageConfirmedAt || null,
    earlyStartConfirmedAt: meta.earlyStartConfirmedAt || null,
  }
}

/**
 * F11: atomic once-only claim per subscription in contract_confirmations.
 * `claim` is true only for the one delivery that inserted the row; a claim
 * older than CLAIM_STALE_MS without sent_at (process died mid-send) may be
 * taken over.
 */
export type ConfirmationClaims = {
  claim: (subscriptionId: string, now: Date) => Promise<"claimed" | "already_sent" | "in_progress">
  release: (subscriptionId: string) => Promise<unknown>
  markSent: (subscriptionId: string, now: Date) => Promise<unknown>
}

export const CLAIM_STALE_MS = 15 * 60 * 1000

const isUniqueViolation = (error: unknown) => (error as { code?: string } | null)?.code === "P2002"

export const prismaConfirmationClaims = (db: Record<string, any>): ConfirmationClaims => ({
  claim: async (subscriptionId, now) => {
    try {
      await db.contractConfirmation.create({ data: { subscriptionId, claimedAt: now } })
      return "claimed"
    } catch (error) {
      if (!isUniqueViolation(error)) throw error
    }
    const row = await db.contractConfirmation.findUnique({ where: { subscriptionId } })
    if (row?.sentAt) return "already_sent"
    // Take over a stale claim; updateMany with the old time is atomic.
    const taken = await db.contractConfirmation.updateMany({
      where: { subscriptionId, sentAt: null, claimedAt: { lt: new Date(now.getTime() - CLAIM_STALE_MS) } },
      data: { claimedAt: now },
    })
    return taken.count === 1 ? "claimed" : "in_progress"
  },
  release: (subscriptionId) => db.contractConfirmation.deleteMany({ where: { subscriptionId, sentAt: null } }),
  markSent: (subscriptionId, now) => db.contractConfirmation.update({ where: { subscriptionId }, data: { sentAt: now } }),
})

export class ConfirmationSendError extends Error {}

const MARK_ATTEMPTS = 3

/**
 * Review N6: the mail is out; a failing markSent must not make the webhook
 * answer 500, or a retry after CLAIM_STALE_MS would send the mail again.
 * Try a few times, then log; the Stripe marker set next still guards.
 */
const markSentWithRetry = async (claims: ConfirmationClaims, subscriptionId: string, now: Date) => {
  for (let attempt = 1; attempt <= MARK_ATTEMPTS; attempt += 1) {
    try {
      await claims.markSent(subscriptionId, now)
      return true
    } catch (error) {
      if (attempt === MARK_ATTEMPTS) console.error("[VectoBeat] Could not mark the contract confirmation as sent:", error)
    }
  }
  return false
}

type Deps = {
  send?: typeof sendNotificationEmail
  /** Stripe metadata marker, kept as a visible hint in the dashboard. */
  markSent: (subscriptionId: string, sentAt: string) => Promise<unknown>
  claims?: ConfirmationClaims | null
  now?: Date
}

/** Sends the confirmation once per subscription; Stripe may deliver the event more than once. */
export const sendContractConfirmation = async (
  session: Stripe.Checkout.Session,
  subscription: Stripe.Subscription,
  deps: Deps,
): Promise<"sent" | "already_sent" | "in_progress" | "no_email"> => {
  if (subscription.metadata?.[CONFIRMATION_MARKER]) return "already_sent"
  const order = orderFromCheckout(session, subscription)
  if (!order) return "no_email"
  const now = deps.now ?? new Date()
  let claims = deps.claims
  if (claims === undefined) {
    const db = getPrismaClient() as unknown as Record<string, any> | null
    // Without the generated model (prisma generate not run) there is no
    // claim table; then only the Stripe marker guards against a second mail.
    claims = db?.contractConfirmation ? prismaConfirmationClaims(db) : null
    if (!claims) console.warn("[VectoBeat] contract_confirmations unavailable; confirmation is not claimed atomically")
  }
  if (claims) {
    const state = await claims.claim(subscription.id, now)
    if (state !== "claimed") return state
  }
  const send = deps.send ?? sendNotificationEmail
  const result = await send(buildContractConfirmation(order))
  if (!result?.delivered) {
    // F11: free the claim and fail; the webhook answers 500 and Stripe
    // delivers the event again (retries for up to three days).
    if (claims) await claims.release(subscription.id)
    throw new ConfirmationSendError(`contract confirmation not delivered: ${result?.reason ?? "unknown"}`)
  }
  if (claims) await markSentWithRetry(claims, subscription.id, now)
  try {
    await deps.markSent(subscription.id, now.toISOString())
  } catch (error) {
    console.error("[VectoBeat] Could not mark the confirmation in Stripe:", error)
  }
  return "sent"
}
