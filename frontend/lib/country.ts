import { localeOf, type UiLanguage } from "./i18n/languages"

/** Cookie of the chosen country. It decides currency, dates and numbers, never the language. */
export const COUNTRY_KEY = "country"

/** Countries that pay in euro. */
const EURO = "AD AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA XK".split(" ")

/** Countries whose currency the European Central Bank publishes a daily rate for. All others see euro. */
const OTHERS: Record<string, string> = {
  AU: "AUD", BR: "BRL", CA: "CAD", CH: "CHF", CN: "CNY", CZ: "CZK", DK: "DKK", FO: "DKK", GB: "GBP", GL: "DKK", HK: "HKD", HU: "HUF", ID: "IDR", IL: "ILS",
  IN: "INR", IS: "ISK", JP: "JPY", KR: "KRW", LI: "CHF", MX: "MXN", MY: "MYR", NO: "NOK", NZ: "NZD", PH: "PHP", PL: "PLN", PR: "USD", RO: "RON", SE: "SEK",
  SG: "SGD", TH: "THB", TR: "TRY", US: "USD", ZA: "ZAR",
}
/** Reads euro, but dates and numbers still follow the country. */
const EURO_SHOWN = "AE AL AR BA CL CO EG GE MA MD MK PE PK RS SA TN TW UA VN".split(" ")

const known = (value: string | null | undefined) => {
  const code = value?.trim().toUpperCase() ?? ""
  return EURO.includes(code) || code in OTHERS || EURO_SHOWN.includes(code) ? code : null
}

export const currencyOf = (country: string | null) => (country && OTHERS[country]) || "EUR"

/**
 * The visitor's choice, then the first language tag of the browser. No address
 * lookup by IP. "en" alone is spoken in too many places to mean a country.
 */
export const detectCountry = (stored: string | null | undefined, browser: string | null | undefined): string | null => {
  const chosen = known(stored)
  if (chosen) return chosen
  const tag = browser?.split(",")[0]?.split(";")[0]?.trim()
  if (!tag || tag === "*" || /^en$/i.test(tag)) return null
  try {
    return known(new Intl.Locale(tag).maximize().region)
  } catch {
    return null
  }
}

/** Locale for Intl: the words of the language, dates and numbers of the country. */
export const localeFor = (language: UiLanguage, country: string | null) => (country ? `${language}-${country}` : localeOf(language))

export const countryOptions = (language: UiLanguage) => {
  const names = new Intl.DisplayNames([localeOf(language)], { type: "region" })
  return [...EURO, ...Object.keys(OTHERS), ...EURO_SHOWN]
    .map((code) => ({ code, name: names.of(code) ?? code, currency: currencyOf(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, localeOf(language)))
}
