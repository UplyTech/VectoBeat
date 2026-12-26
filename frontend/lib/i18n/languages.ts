/**
 * Every language of website and panel.
 *
 * Adding one takes three steps, no page has to be touched:
 *   1. npm run i18n -- add fr        creates lib/i18n/messages/fr.json with every text
 *   2. translate the values in that file
 *   3. add the language here
 * English is the source. A text without translation is shown in English.
 */
export const LANGUAGES = {
  en: { name: "English", locale: "en-GB", dir: "ltr" },
  de: { name: "Deutsch", locale: "de-DE", dir: "ltr" },
} as const satisfies Record<string, { name: string; locale: string; dir: "ltr" | "rtl" }>

export type UiLanguage = keyof typeof LANGUAGES
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as UiLanguage[]
export const isUiLanguage = (value: unknown): value is UiLanguage => typeof value === "string" && Object.hasOwn(LANGUAGES, value)

/** Locale for Intl: `new Date().toLocaleDateString(localeOf(language))`. */
export const localeOf = (language: UiLanguage) => LANGUAGES[language].locale
