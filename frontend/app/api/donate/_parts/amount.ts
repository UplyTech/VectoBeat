/** How much, and in which language. */
import { setting } from "@/lib/settings"

export const MIN_CENTS = 50
export const currencyNow = () => (setting("STRIPE_DEFAULT_CURRENCY") || "eur").toLowerCase()
export const smallestAmount = () => Math.floor(Math.max(MIN_CENTS, Number(setting("DONATION_MIN_AMOUNT_CENTS")) || MIN_CENTS))

const allowedLocales = [
  "auto",
  "bg",
  "cs",
  "da",
  "de",
  "el",
  "en",
  "en-gb",
  "es",
  "es-419",
  "et",
  "fi",
  "fil",
  "fr",
  "fr-ca",
  "hr",
  "hu",
  "id",
  "it",
  "ja",
  "ko",
  "lt",
  "lv",
  "ms",
  "mt",
  "nb",
  "nl",
  "pl",
  "pt",
  "pt-br",
  "ro",
  "ru",
  "sk",
  "sl",
  "sv",
  "th",
  "tr",
  "vi",
  "zh",
  "zh-hk",
  "zh-tw",
]

export const parseAmountToCents = (value?: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(smallestAmount(), Math.floor(value * 100))
  }
  if (typeof value === "string") {
    const parsed = Number(value.replace(",", "."))
    if (Number.isFinite(parsed)) {
      return Math.max(smallestAmount(), Math.floor(parsed * 100))
    }
  }
  return null
}

export const resolveLocale = (input?: unknown): string => {
  const requested = typeof input === "string" ? input.trim().toLowerCase() : ""
  const envLocale = setting("STRIPE_LOCALE")?.trim().toLowerCase() ?? ""
  return allowedLocales.find((entry) => entry === requested) ?? allowedLocales.find((entry) => entry === envLocale) ?? "de"
}
