import { cache } from "react"
import { cookies, headers } from "next/headers"
import { COUNTRY_KEY, detectCountry, localeFor } from "./country"
import { pick, translate, type Words } from "./i18n/translate"
import { isOnline, isStandard, isUiLanguage } from "./i18n/languages"
import { languagePack, loadLanguage, overlayFor, refreshOnline } from "./translations"
import { LANGUAGE_KEY, detectUiLanguage, type UiLanguage } from "./ui-language-detect"

/** Translators and the team see a language before it is online. Loaded when needed: hardly any visitor asks for that. */
const mayPreview = cache(async (language: UiLanguage): Promise<boolean> => {
  try {
    const [{ getViewer }, { languagesOf }] = await Promise.all([import("./community/viewer"), import("./community/translators")])
    const viewer = await getViewer()
    return Boolean(viewer) && ((await languagesOf(viewer!.id, viewer!.role)) as string[]).includes(language)
  } catch {
    return false
  }
})

/** Language of this request: the visitor's choice, then the browser. Clients that send nothing (crawlers) get English. */
export const getUiLanguage = async (): Promise<UiLanguage> => {
  await refreshOnline()
  const stored = (await cookies()).get(LANGUAGE_KEY)?.value
  const preview = isUiLanguage(stored) && !isOnline(stored) && (await mayPreview(stored)) ? stored : null
  const language = preview ?? detectUiLanguage(stored, (await headers()).get("accept-language") || "en")
  // Every text of a server component comes through here first.
  await loadLanguage(language)
  return language
}

/** What the root layout hands to the browser: the few accepted texts of a standard language, or the script with all of another one. */
export const languageForBrowser = async (language: UiLanguage) =>
  isStandard(language) ? { accepted: await overlayFor(language), script: null } : { accepted: undefined, script: `/api/i18n/${language}?v=${(await languagePack(language)).key}` }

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

/** What `getText` hands over, for parts of a page that get it from there. */
export type PageText = Awaited<ReturnType<typeof getText>>
