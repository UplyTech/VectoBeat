export type UiLanguage = "de" | "en"

/** Cookie and localStorage key of the chosen language. */
export const LANGUAGE_KEY = "preferred_language"

/**
 * German unless the stored account language or the browser asks for
 * something else (issue #55).
 */
export const detectUiLanguage = (stored: string | null | undefined, browser: string | null | undefined): UiLanguage => {
  const pick = (value: string | null | undefined) => {
    const lower = (value ?? "").trim().toLowerCase()
    if (lower.startsWith("de")) return "de" as const
    if (lower.startsWith("en")) return "en" as const
    return null
  }
  const fromStore = pick(stored)
  if (fromStore) return fromStore
  if (!browser || !browser.trim()) return "de"
  return pick(browser) === "de" ? "de" : "en"
}

/** Link to a legal page in the given language (German is the default). */
export const legalHref = (path: string, language: UiLanguage) => (language === "en" ? `${path}?lang=en` : path)
