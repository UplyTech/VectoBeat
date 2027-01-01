/** The confirmation of an order as a mail. */
import type Stripe from "stripe"
import { escapeMarkdown as md, renderMarkdownEmail } from "../email-templates"
import { terms } from "../legal/terms"
import { withdrawal } from "../legal/withdrawal"
import type { LegalLanguage } from "../legal/types"
import { PROVIDER, SUPPORT_EMAIL } from "../legal/company"
import type { NotificationEmailPayload } from "../mailer"
import { legalPlainText } from "./legal-text"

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
