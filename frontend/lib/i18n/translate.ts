import { saidCommands } from "../command-names"
import { CATALOGS } from "./catalogs"
import type { UiLanguage } from "./languages"

type Pattern = { test: RegExp; result: string }
type Book = { key: string; exact: Record<string, string>; patterns: Pattern[]; found: Map<string, string> }
type Overlay = { key: string; texts: Record<string, string> }

const books = new Map<UiLanguage, Book>()
/**
 * Texts that lie over the catalogue, by language: what volunteers wrote and the team accepted, until
 * the next version contains it. For languages outside of catalogs.ts it is everything they have.
 * One place for all parts of the server; in the browser the script /api/i18n/<language> fills it.
 */
const overlays = ((globalThis as { vectobeatTexts?: Partial<Record<UiLanguage, Overlay>> }).vectobeatTexts ??= {})

/** `key` changes with the texts. Without one it is made from them, which is fine for a few. */
export const layOver = (language: UiLanguage, texts: Record<string, string>, key?: string) => {
  const now = overlays[language]
  if (now && (now.texts === texts || (key !== undefined && now.key === key))) return
  const next = key ?? JSON.stringify(texts)
  if ((now?.key ?? "{}") !== next) overlays[language] = { key: next, texts }
}

/** The stored translation of exactly this text, for names of commands. */
export const laidOver = (language: UiLanguage, text: string): string | null => overlays[language]?.texts[text] || null

/** Keys with `{}` match any text at that place: "{} of {} servers" -> "{} von {} Servern". */
const openBook = (language: UiLanguage): Book => {
  const over = overlays[language]
  const key = over?.key ?? "{}"
  const open = books.get(language)
  if (open?.key === key) return open
  const exact = over ? { ...CATALOGS[language], ...over.texts } : (CATALOGS[language] ?? {})
  const patterns = Object.entries(exact)
    .filter(([key, value]) => key.includes("{}") && value)
    .sort(([a], [b]) => b.length - a.length)
    .map(([key, result]) => ({
      test: new RegExp(`^${key.split("{}").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`, "s"),
      result,
    }))
  const book = { key, exact, patterns, found: new Map<string, string>() }
  books.set(language, book)
  return book
}

const lookup = (text: string, { exact, patterns }: Book) => {
  if (Object.hasOwn(exact, text) && exact[text]) return exact[text]
  for (const { test, result } of patterns) {
    const match = test.exec(text)
    if (!match) continue
    let index = 0
    return result.replace(/\{\}/g, () => match[++index] ?? "")
  }
  return text
}

/** Translates an English interface text. Surrounding spaces are kept; unknown texts come back unchanged. */
export const translate = (text: string, language: UiLanguage): string => {
  if (language === "en") return text
  const core = text.trim().replace(/\s+/g, " ")
  if (!core || !/\p{L}/u.test(core)) return text
  const book = openBook(language)
  let translated = book.found.get(core)
  if (translated === undefined) {
    translated = lookup(core, book)
    if (book.found.size > 5000) book.found.clear()
    book.found.set(core, translated)
  }
  if (translated === core) return text
  return `${/^\s*/.exec(text)?.[0] ?? ""}${translated}${/\s*$/.exec(text)?.[0] ?? ""}`
}

/** A text with its German version next to it. Other languages come from their catalogue, looked up by the English text. */
export type Words<T = string> = { en: T } & Partial<Record<UiLanguage, T>>

const translateAll = <T>(value: T, language: UiLanguage): T => {
  if (typeof value === "string") return translate(value, language) as T
  if (Array.isArray(value)) return value.map((entry) => translateAll(entry, language)) as T
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, translateAll(entry, language)])) as T
  }
  return value
}

/** People read the names of commands as Discord shows them in their language. */
const spoken = <T>(value: T, language: UiLanguage): T => {
  if (language === "en") return value
  if (typeof value === "string") return saidCommands(value, language) as T
  if (Array.isArray(value)) return value.map((entry) => spoken(entry, language)) as T
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, spoken(entry, language)])) as T
  return value
}

export const pick = <T>(value: Words<T>, language: UiLanguage): T => spoken(value[language] ?? translateAll(value.en, language), language)
