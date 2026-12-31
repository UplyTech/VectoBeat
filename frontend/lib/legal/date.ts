import type { LegalLanguage } from "./types"

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

export const UPDATED: Record<LegalLanguage, string> = { de: "Stand", en: "Last updated" }

export const formatLegalDate = (iso: string, lang: LegalLanguage) => {
  const [year, month, day] = iso.split("-").map(Number)
  if (!year || !month || !day) return iso
  return lang === "de" ? `${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}.${year}` : `${day} ${MONTHS_EN[month - 1]} ${year}`
}

/** `?lang=en` selects English; everything else shows German (issue #55: German visible first). */
export const resolveLegalLanguage = (value: string | string[] | undefined): LegalLanguage => ((Array.isArray(value) ? value[0] : value) === "en" ? "en" : "de")
