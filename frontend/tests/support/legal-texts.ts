/** What the tests "legal-texts" share. */
import { imprint } from "@/lib/legal/imprint"
import { privacy } from "@/lib/legal/privacy"
import { terms } from "@/lib/legal/terms"
import { withdrawal } from "@/lib/legal/withdrawal"
import { technology } from "@/lib/legal/technology"
import { documentText, type LegalDocumentSet } from "@/lib/legal/types"

export const SETS: Record<string, LegalDocumentSet> = { imprint, privacy, terms, withdrawal, technology }
export const textOf = (set: LegalDocumentSet, lang: "de" | "en") => documentText(set[lang])
