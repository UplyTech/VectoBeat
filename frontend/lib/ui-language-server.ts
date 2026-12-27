import { cookies, headers } from "next/headers"
import { COUNTRY_KEY, detectCountry, localeFor } from "./country"
import { pick, translate, type Words } from "./i18n/translate"
import { LANGUAGE_KEY, detectUiLanguage, type UiLanguage } from "./ui-language-detect"

/** Language of this request: the visitor's choice, then the browser. Clients that send nothing (crawlers) get English. */
export const getUiLanguage = async (): Promise<UiLanguage> => {
  const stored = (await cookies()).get(LANGUAGE_KEY)?.value
  return detectUiLanguage(stored, (await headers()).get("accept-language") || "en")
}

/** Country of this request, for currency, dates and numbers. */
export const getCountry = async () => detectCountry((await cookies()).get(COUNTRY_KEY)?.value, (await headers()).get("accept-language"))

/** `text({ en, de })` for server components. */
export const getText = async () => {
  const language = await getUiLanguage()
  return Object.assign(<T,>(value: Words<T>) => pick(value, language), { language, locale: localeFor(language, await getCountry()) })
}

/** Like `useTr` for server components: English text in, string in the visitor's language out. */
export const getTr = async () => {
  const language = await getUiLanguage()
  return (text: string) => translate(text, language)
}
