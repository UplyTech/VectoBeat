/** What was bought. */

export interface CheckoutSummary {
  id: string
  status: string | null
  paymentStatus: string | null
  amountTotal: number | null
  currency: string | null
  customerEmail: string | null
  customerName: string | null
  subscriptionId: string | null
  nextBilling: string | null
  tierId: string | null
  billingCycle: string | null
  guildId: string | null
  guildName: string | null
}

export const currencyFormatter = (currency: string, locale: string) =>
  new Intl.NumberFormat(locale, { style: "currency", currency: currency.toUpperCase() })

export const maskSessionId = (value: string | null) => {
  if (!value) return "unknown"
  const trimmed = value.replace(/^cs_[^_]*_/i, "")
  const tail = trimmed.slice(-8)
  return `••••${tail}`
}
