import { LANGUAGE_CODES, isOnline, type UiLanguage } from "./i18n/languages"

export type { UiLanguage } from "./i18n/languages"

/** Cookie and localStorage key of the chosen language. */
export const LANGUAGE_KEY = "preferred_language"

const known = (value: string | null | undefined): UiLanguage | null => {
  const code = (value ?? "").trim().toLowerCase().split(/[-_]/)[0]
  // One that is still being translated counts as unknown. Its preview is up to lib/ui-language-server.ts.
  return isOnline(code) ? code : null
}

/**
 * The stored choice first, then the languages of the browser in their order
 * ("fr-CH, de;q=0.9, en;q=0.8"). A browser that names only languages we do
 * not have gets English, no information at all means German (issue #55).
 */
export const detectUiLanguage = (stored: string | null | undefined, browser: string | null | undefined): UiLanguage => {
  const chosen = known(stored)
  if (chosen) return chosen
  if (!browser?.trim()) return "de"
  const wishes = browser
    .split(",")
    .map((part) => {
      const [tag, quality] = part.split(";q=")
      return { language: known(tag), weight: quality === undefined ? 1 : Number(quality) || 0 }
    })
    .sort((a, b) => b.weight - a.weight)
  return wishes.find((wish) => wish.language)?.language ?? "en"
}

/** Link to a legal page. These exist in German (binding, no parameter) and English; all other languages read the English one. */
export const legalHref = (path: string, language: UiLanguage) => (language === "de" ? path : `${path}?lang=en`)

export { LANGUAGE_CODES }
