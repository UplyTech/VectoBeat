import { CATALOGS } from "./catalogs"
import type { UiLanguage } from "./languages"

type Pattern = { test: RegExp; result: string }
type Book = { exact: Record<string, string>; patterns: Pattern[]; found: Map<string, string> }

const books = new Map<UiLanguage, Book>()
/** Accepted suggestions from /translate, by language. They win over the file until the next version contains them. */
const overlays = new Map<UiLanguage, { key: string; texts: Record<string, string> }>()

export const layOver = (language: UiLanguage, texts: Record<string, string>) => {
  const key = JSON.stringify(texts)
  if ((overlays.get(language)?.key ?? "{}") === key) return
  overlays.set(language, { key, texts })
  books.delete(language)
}

/** Keys with `{}` match any text at that place: "{} of {} servers" -> "{} von {} Servern". */
const openBook = (language: UiLanguage): Book => {
  const open = books.get(language)
  if (open) return open
  const over = overlays.get(language)?.texts
  const exact = over ? { ...CATALOGS[language], ...over } : (CATALOGS[language] ?? {})
  const patterns = Object.entries(exact)
    .filter(([key, value]) => key.includes("{}") && value)
    .sort(([a], [b]) => b.length - a.length)
    .map(([key, result]) => ({
      test: new RegExp(`^${key.split("{}").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`, "s"),
      result,
    }))
  const book = { exact, patterns, found: new Map<string, string>() }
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

export const pick = <T>(value: Words<T>, language: UiLanguage): T => value[language] ?? translateAll(value.en, language)
