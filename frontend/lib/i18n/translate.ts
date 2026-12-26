import type { UiLanguage } from "../ui-language-detect"
import { DE } from "./de"

type Pattern = { test: RegExp; result: string }

// Keys with `{}` match any text at that place: "{} of {} servers" -> "{} von {} Servern".
const patterns: Pattern[] = Object.entries(DE)
  .filter(([key]) => key.includes("{}"))
  .sort(([a], [b]) => b.length - a.length)
  .map(([key, result]) => ({
    test: new RegExp(`^${key.split("{}").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`, "s"),
    result,
  }))
const found = new Map<string, string>()

const lookup = (text: string) => {
  if (Object.hasOwn(DE, text)) return DE[text]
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
  if (!core || !/[A-Za-z]/.test(core)) return text
  let translated = found.get(core)
  if (translated === undefined) {
    translated = lookup(core)
    if (found.size > 5000) found.clear()
    found.set(core, translated)
  }
  if (translated === core) return text
  return `${/^\s*/.exec(text)?.[0] ?? ""}${translated}${/\s*$/.exec(text)?.[0] ?? ""}`
}
