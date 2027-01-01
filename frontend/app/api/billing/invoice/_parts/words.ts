/** Language, money and dates. */
import type { UiLanguage } from "@/lib/ui-language-detect"
import { localeOf } from "@/lib/i18n/languages"
import { pick, type Words } from "@/lib/i18n/translate"
import type { Invoice } from "./stripe"
import { COMPANY, stripIdentifierPrefix } from "./company"

/** Language, money and dates of this invoice. */
export const wordsFor = (language: UiLanguage, { currency, invoiceNumber, customerId }: Invoice) => {
  const say = <T,>(words: Words<T>) => pick(words, language)
  const country = say(COMPANY.country)
  const formatDay = (value: string) => new Date(value).toLocaleDateString(localeOf(language), { day: "2-digit", month: "2-digit", year: "numeric" })
  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat(localeOf(language), { style: "currency", currency: currency.toUpperCase() }).format(amount / 100)

  const displayInvoiceNumber = stripIdentifierPrefix(invoiceNumber) || invoiceNumber
  const displayCustomerId = stripIdentifierPrefix(customerId) || customerId

  return { say, country, formatDay, formatCurrency, displayInvoiceNumber, displayCustomerId, locale: localeOf(language) }
}
