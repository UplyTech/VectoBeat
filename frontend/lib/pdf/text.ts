/** Text that the fonts of a PDF can show. */
import { localeOf } from "../i18n/languages"
import type { UiLanguage } from "../ui-language-detect"

const PDF_CHAR_REPLACEMENTS: Record<string, string> = {
  "’": "'",
  "‘": "'",
  "‚": ",",
  "“": '"',
  "”": '"',
  "„": '"',
  "—": "-",
  "–": "-",
  "-": "-",
  "·": "-",
  "…": "...",
  "->": "->",
  "←": "<-",
  "↔": "<->",
  "↗": "->",
  "↘": "->",
  "™": "TM",
  "®": "(R)",
  "©": "(C)",
  " ": " ",
  " ": " ",
}

export const sanitizePdfText = (value: unknown) => {
  if (value === null || value === undefined) {
    return ""
  }
  const input = String(value)
  let output = ""
  for (const char of input) {
    const replacement = PDF_CHAR_REPLACEMENTS[char]
    if (replacement) {
      output += replacement
      continue
    }
    const code = char.charCodeAt(0)
    if (code >= 32 && code <= 255) {
      output += char
    } else {
      output += "?"
    }
  }
  return output
}

/** Date and time for tables and labels, "-" when there is none. */
export const formatPdfDate = (date: Date | string | null | undefined, language: UiLanguage) => {
  if (!date) return "-"
  try {
    return new Date(date).toLocaleString(localeOf(language), {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return "-"
  }
}
