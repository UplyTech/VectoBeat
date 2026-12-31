/**
 * Every language of website and panel. English is the source, and a text without
 * translation is shown in English. How a new one gets here: docs/translations.md.
 */
export const LANGUAGES = {
  en: { name: "English", locale: "en-GB", dir: "ltr" },
  de: { name: "Deutsch", locale: "de-DE", dir: "ltr" },
  fr: { name: "Français", locale: "fr-FR", dir: "ltr" },
  es: { name: "Español", locale: "es-ES", dir: "ltr" },
  it: { name: "Italiano", locale: "it-IT", dir: "ltr" },
  nl: { name: "Nederlands", locale: "nl-NL", dir: "ltr" },
  pl: { name: "Polski", locale: "pl-PL", dir: "ltr" },
  pt: { name: "Português", locale: "pt-PT", dir: "ltr" },
  tr: { name: "Türkçe", locale: "tr-TR", dir: "ltr" },
} as const satisfies Record<string, { name: string; locale: string; dir: "ltr" | "rtl" }>

export type UiLanguage = keyof typeof LANGUAGES

/** These are complete and part of every page. The others load their texts, see lib/i18n/translate.ts. */
export const STANDARD_LANGUAGES = ["en", "de"] as const satisfies readonly UiLanguage[]
export const isStandard = (language: UiLanguage) => (STANDARD_LANGUAGES as readonly UiLanguage[]).includes(language)

/**
 * The languages everybody can choose. This list grows while the website runs: a language
 * joins as soon as enough of it is translated and checked (lib/i18n/online.ts). Server and
 * browser each have one list, shared by all parts of the page.
 */
export const LANGUAGE_CODES: UiLanguage[] = ((globalThis as { vectobeatLanguages?: UiLanguage[] }).vectobeatLanguages ??= [...STANDARD_LANGUAGES])

export const offerLanguages = (codes: readonly UiLanguage[]) => {
  if (codes.join() !== LANGUAGE_CODES.join()) LANGUAGE_CODES.splice(0, LANGUAGE_CODES.length, ...codes)
}

/** A language of the list above, also one that is not online yet. */
export const isUiLanguage = (value: unknown): value is UiLanguage => typeof value === "string" && Object.hasOwn(LANGUAGES, value)
export const isOnline = (value: unknown): value is UiLanguage => (LANGUAGE_CODES as unknown[]).includes(value)

/** Locale for Intl: `new Date().toLocaleDateString(localeOf(language))`. */
export const localeOf = (language: UiLanguage) => LANGUAGES[language].locale
