/** Languages that Stripe's pages speak. */
import { setting } from "@/lib/settings"

const STRIPE_LOCALES = [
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

export const stripeLocale = (requestLocale: unknown) => {
  const requestedLocale = typeof requestLocale === "string" ? requestLocale.trim().toLowerCase() : ""
  const envLocale = setting("STRIPE_LOCALE")?.trim().toLowerCase() ?? ""
  return (
    STRIPE_LOCALES.find((entry) => entry === requestedLocale) ??
    STRIPE_LOCALES.find((entry) => entry === envLocale) ??
    "de"
  )
}
