/**
 * Legal texts (issue #55) as data: one document per language with the same
 * section ids, rendered by components/legal/legal-document.tsx.
 *
 * Inline markup inside strings:
 * - `[label](href)` link (internal path, https URL or mailto:)
 * - `**text**` bold
 * - `[[OFFEN: …]]` an open fact the owner still has to supply; rendered as a
 *   visible warning so it cannot go live unnoticed.
 */
export type LegalLanguage = "de" | "en"

export type LegalBlock =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] }

export type LegalSection = {
  id: string
  title: string
  blocks: LegalBlock[]
}

export type LegalDocument = {
  title: string
  /** Short line under the title. */
  lead?: string
  /** ISO date of the last content change. */
  updated: string
  sections: LegalSection[]
}

export type LegalDocumentSet = Record<LegalLanguage, LegalDocument>

export const p = (text: string): LegalBlock => ({ type: "p", text })
export const ul = (...items: string[]): LegalBlock => ({ type: "ul", items })
export const table = (head: string[], rows: string[][]): LegalBlock => ({ type: "table", head, rows })

export const OPEN_MARKER = /\[\[OFFEN:[^\]]*\]\]/g

/** Every `[[OFFEN: …]]` placeholder in a document, in reading order. */
export const listOpenPlaceholders = (doc: LegalDocument): string[] => {
  const found: string[] = []
  const scan = (text: string | undefined) => {
    if (!text) return
    for (const match of text.matchAll(OPEN_MARKER)) found.push(match[0])
  }
  scan(doc.title)
  scan(doc.lead)
  for (const section of doc.sections) {
    scan(section.title)
    for (const block of section.blocks) {
      if (block.type === "p") scan(block.text)
      else if (block.type === "ul") block.items.forEach(scan)
      else {
        block.head.forEach(scan)
        block.rows.forEach((row) => row.forEach(scan))
      }
    }
  }
  return found
}

/** All plain text of a document, for tests and search. */
export const documentText = (doc: LegalDocument): string => {
  const parts: string[] = [doc.title, doc.lead ?? ""]
  for (const section of doc.sections) {
    parts.push(section.title)
    for (const block of section.blocks) {
      if (block.type === "p") parts.push(block.text)
      else if (block.type === "ul") parts.push(...block.items)
      else parts.push(...block.head, ...block.rows.flat())
    }
  }
  return parts.join("\n")
}
