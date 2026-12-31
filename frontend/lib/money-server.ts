import { currencyOf } from "./country"
import { EURO, parseEcbRates, usableRate, type EcbRates, type Money } from "./exchange-rates"
import { setting } from "./settings"
import { getCountry } from "./ui-language-server"

const ECB_FILE = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml"
let last: EcbRates | null = null
let nextTry = 0

/** Asked at most once an hour, after a failure again in five minutes. Until then the last known file stays in use, as long as it is recent enough. */
const loadRates = async (): Promise<EcbRates | null> => {
  if (Date.now() < nextTry) return last
  try {
    const answer = await fetch(setting("EXCHANGE_RATES_URL") || ECB_FILE, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(3000) })
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    last = parseEcbRates(await answer.text()) ?? last
  } catch (error) {
    nextTry = Date.now() + 300_000
    console.warn("[VectoBeat] Exchange rates not reachable:", error instanceof Error ? error.message : error)
  }
  return last
}

/** Currency of this request. Euro when the country uses it or no recent rate is known. */
export const getMoney = async (): Promise<Money> => {
  const currency = currencyOf(await getCountry())
  if (currency === "EUR") return EURO
  const rates = await loadRates()
  const rate = usableRate(rates, currency)
  return rate && rates ? { currency, rate, date: rates.date } : EURO
}
