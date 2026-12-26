import type { UiLanguage } from "./languages"
import de from "./messages/de.json"

/** Translations by language, keyed by the English text. English itself needs none. */
export const CATALOGS: Partial<Record<UiLanguage, Record<string, string>>> = { de }
