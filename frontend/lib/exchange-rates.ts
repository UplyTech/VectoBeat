/** Daily reference rates of the European Central Bank: how much one euro is worth. */
export type EcbRates = { date: string; rates: Record<string, number> }
/** What a visitor sees. `date` is the day of the rate, null for euro. */
export type Money = { currency: string; rate: number; date: string | null }

export const EURO: Money = { currency: "EUR", rate: 1, date: null }
/** Holidays such as Easter pause the file for up to five days. Anything older is not shown any more. */
const MAX_AGE_DAYS = 7

export const parseEcbRates = (xml: string): EcbRates | null => {
  const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1]
  const rates: Record<string, number> = {}
  for (const [, currency, value] of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) {
    const rate = Number(value)
    if (Number.isFinite(rate) && rate > 0) rates[currency] = rate
  }
  return date && Object.keys(rates).length ? { date, rates } : null
}

export const usableRate = (rates: EcbRates | null, currency: string, now = new Date()): number | null => {
  if (!rates) return null
  const age = (now.getTime() - new Date(`${rates.date}T00:00:00Z`).getTime()) / 86_400_000
  return age <= MAX_AGE_DAYS ? (rates.rates[currency] ?? null) : null
}

/** Whole amounts without ".00", all others with the digits of the currency. */
export const priceFormatter = (locale: string, money: Pick<Money, "currency" | "rate">) => (euro: number) => {
  const amount = euro * money.rate
  const whole = Number.isInteger(amount)
  return new Intl.NumberFormat(locale, { style: "currency", currency: money.currency, ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}) }).format(amount)
}
