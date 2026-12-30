import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib"
import { tokenizeInline } from "./inline"
import type { LegalDocument, LegalLanguage } from "./types"

const PAGE = { width: 595.28, height: 841.89, side: 62, top: 70, bottom: 64 }
const WIDTH = PAGE.width - 2 * PAGE.side
const INK = rgb(0.1, 0.08, 0.13)
const SOFT = rgb(0.42, 0.39, 0.46)

/** Text without markup. The address of a link stands behind its label, because paper cannot be clicked. */
const plain = (text: string, site: string) =>
  tokenizeInline(text)
    .map((token) => {
      if (token.kind !== "link") return token.value
      const address = token.href.replace("mailto:", "").replace(/^\//, `${site}/`)
      return token.label === address || address.endsWith(token.label) ? token.label : `${token.label} (${address})`
    })
    .join("")

/** A legal text as PDF, page numbers included. The short summaries are left out: only the text itself counts. */
export const legalPdf = async (doc: LegalDocument, lang: LegalLanguage, updated: string, site: string) => {
  const pdf = await PDFDocument.create()
  const [regular, bold] = [await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold)]
  const known = new Set(regular.getCharacterSet())
  const safe = (text: string) => [...text.replaceAll("\u202f", " ")].map((char) => (known.has(char.codePointAt(0)!) ? char : "?")).join("")
  pdf.setTitle(`${doc.title}, VectoBeat`)
  pdf.setLanguage(lang)
  let page = pdf.addPage([PAGE.width, PAGE.height])
  let y = PAGE.height - PAGE.top

  const room = (height: number) => {
    if (y - height >= PAGE.bottom) return
    page = pdf.addPage([PAGE.width, PAGE.height])
    y = PAGE.height - PAGE.top
  }
  const lines = (text: string, font: PDFFont, size: number, width: number) => {
    const result: string[] = []
    for (const paragraph of text.split("\n").map(safe)) {
      let line = ""
      for (const word of paragraph.split(" ")) {
        const longer = line ? `${line} ${word}` : word
        if (line && font.widthOfTextAtSize(longer, size) > width) {
          result.push(line)
          line = word
        } else line = longer
      }
      result.push(line)
    }
    return result
  }
  const write = (text: string, { font = regular, size = 10, indent = 0, after = 7, colour = INK, mark = "" } = {}) => {
    lines(text, font, size, WIDTH - indent).forEach((line, index) => {
      room(size * 1.45)
      y -= size * 1.45
      if (mark && index === 0) page.drawText(mark, { x: PAGE.side + indent - 11, y, size, font, color: colour })
      page.drawText(line, { x: PAGE.side + indent, y, size, font, color: colour })
    })
    y -= after
  }

  write(doc.title, { font: bold, size: 22, after: 4 })
  if (doc.lead) write(doc.lead, { size: 11, after: 2, colour: SOFT })
  write(updated, { size: 9, after: 16, colour: SOFT })
  for (const section of doc.sections) {
    room(60) // a heading never stands alone at the end of a page
    y -= 8
    write(section.title, { font: bold, size: 13, after: 4 })
    for (const block of section.blocks) {
      if (block.type === "p") write(plain(block.text, site))
      else if (block.type === "ul") for (const item of block.items) write(plain(item, site), { indent: 14, after: 4, mark: "•" })
      else
        for (const row of block.rows) {
          write(plain(row[0], site), { font: bold, after: 0 })
          write(row.slice(1).map((cell, index) => `${block.head[index + 1]}: ${plain(cell, site)}`).join("\n"), { indent: 14, after: 6 })
        }
    }
  }
  const pages = pdf.getPages()
  pages.forEach((sheet, index) => {
    const label = `${index + 1} / ${pages.length}`
    sheet.drawText(label, { x: PAGE.width - PAGE.side - regular.widthOfTextAtSize(label, 8), y: 36, size: 8, font: regular, color: SOFT })
    sheet.drawText(safe(`VectoBeat, ${doc.title}`), { x: PAGE.side, y: 36, size: 8, font: regular, color: SOFT })
  })
  return pdf.save()
}
