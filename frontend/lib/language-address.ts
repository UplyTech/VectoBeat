import { LANGUAGE_CODES, isUiLanguage, type UiLanguage } from "./i18n/languages"

/** `?lang=de` opens a page in one language. Search engines need an address of its own for each. */
export const LANGUAGE_PARAMETER = "lang"

/** These pages have their own rule: German without the parameter, English with `?lang=en` (legalHref). */
const OWN_RULE = ["/privacy", "/terms", "/imprint", "/widerrufsbelehrung", "/vertraege-kuendigen", "/technik", "/api", "/blog/feed.xml"]

/** English is what a visitor without any wish gets, so it needs no parameter. */
export const pathIn = (path: string, language: UiLanguage | undefined) => (!language || language === "en" ? path : `${path}?${LANGUAGE_PARAMETER}=${language}`)

/** For hreflang: every language that is online, and the plain address for everybody else. */
export const languagePaths = (path: string): Record<string, string> => ({
  ...Object.fromEntries(LANGUAGE_CODES.map((language) => [language, pathIn(path, language)])),
  "x-default": path,
})

/** The language a link asks for, or null where the parameter does not count. */
export const languageOfLink = (path: string, value: string | null): UiLanguage | null => {
  if (!isUiLanguage(value) || OWN_RULE.some((own) => path === own || path.startsWith(`${own}/`))) return null
  return value
}
