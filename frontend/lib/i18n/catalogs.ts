import type { UiLanguage } from "./languages"
import de from "./messages/de.json"

/**
 * Translations by language, keyed by the English text. English itself needs none.
 * Everything here is sent to every visitor. All further languages are in more-catalogs.ts.
 */
export const CATALOGS: Partial<Record<UiLanguage, Record<string, string>>> = { de }
