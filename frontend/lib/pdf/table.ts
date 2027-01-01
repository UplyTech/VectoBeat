/** A table over several pages. */
import { rgb } from "pdf-lib"
import { MARGIN, COLOR_SECONDARY, CONTENT_WIDTH, COLOR_TEXT, COLOR_TABLE_STRIPE } from "./layout"
import { sanitizePdfText } from "./text"
import type { PdfGenerator } from "../pdf-generator"

export const drawPdfTable = (pdf: PdfGenerator, headers: string[], rows: string[][], colWidths: number[]) => {
  const rowHeight = 24
  const fontSize = 9

  pdf.checkPageBreak(rowHeight * 2)

  // Draw Header
  let currentX = MARGIN

  // Header Background
  pdf.page.drawRectangle({
    x: MARGIN,
    y: pdf.cursorY - 8,
    width: CONTENT_WIDTH,
    height: rowHeight,
    color: COLOR_SECONDARY,
  })

  headers.forEach((header, i) => {
    pdf.page.drawText(sanitizePdfText(header), {
      x: currentX + 5,
      y: pdf.cursorY,
      size: fontSize,
      font: pdf.boldFont,
      color: rgb(1, 1, 1),
    })
    currentX += colWidths[i]
  })

  pdf.cursorY -= rowHeight

  // Draw Rows
  rows.forEach((row, rowIndex) => {
    pdf.checkPageBreak(rowHeight)

    currentX = MARGIN

    // Zebra Striping
    if (rowIndex % 2 === 0) {
      pdf.page.drawRectangle({
        x: MARGIN,
        y: pdf.cursorY - 8,
        width: CONTENT_WIDTH,
        height: rowHeight,
        color: COLOR_TABLE_STRIPE,
      })
    }

    row.forEach((cell, i) => {
      let text = sanitizePdfText(cell)
      // Truncate if too long
      const maxWidth = colWidths[i] - 10
      if (pdf.font.widthOfTextAtSize(text, fontSize) > maxWidth) {
        while (text.length > 0 && pdf.font.widthOfTextAtSize(text + "...", fontSize) > maxWidth) {
          text = text.slice(0, -1)
        }
        text += "..."
      }

      pdf.page.drawText(text, {
        x: currentX + 5,
        y: pdf.cursorY,
        size: fontSize,
        font: pdf.font,
        color: COLOR_TEXT,
      })
      currentX += colWidths[i]
    })

    pdf.cursorY -= rowHeight
  })

  pdf.cursorY -= 15 // Space after table
}
