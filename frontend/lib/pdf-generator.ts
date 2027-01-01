/** Draws the PDF with the data of a person. */
import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage, PDFImage } from "pdf-lib"
import fs from "fs/promises"
import type { UiLanguage } from "./ui-language-detect"
import { logError } from "./utils/error-handling"
import { PAGE_HEIGHT, MARGIN, PAGE_WIDTH, COLOR_SECONDARY, COLOR_TEXT_LIGHT, CONTENT_WIDTH, COLOR_TEXT } from "./pdf/layout"
import { sanitizePdfText } from "./pdf/text"
import { drawPageHeader } from "./pdf/page-header"
import { drawPageFooter } from "./pdf/page-footer"
import { drawPdfTable } from "./pdf/table"
import { drawLegalPage } from "./pdf/legal-page"

export class PdfGenerator {
  doc: PDFDocument
  font!: PDFFont
  boldFont!: PDFFont
  logoImage?: PDFImage
  page!: PDFPage
  cursorY: number
  logoPath?: string
  language: UiLanguage

  constructor(doc: PDFDocument, logoPath?: string, language: UiLanguage = "en") {
    this.doc = doc
    this.cursorY = PAGE_HEIGHT - MARGIN
    this.logoPath = logoPath
    this.language = language
  }

  async init() {
    this.font = await this.doc.embedFont(StandardFonts.Helvetica)
    this.boldFont = await this.doc.embedFont(StandardFonts.HelveticaBold)

    if (this.logoPath) {
      try {
        const logoBytes = await fs.readFile(this.logoPath)
        // Determine type based on extension or try both
        if (this.logoPath.endsWith('.png')) {
          this.logoImage = await this.doc.embedPng(logoBytes)
        } else if (this.logoPath.endsWith('.jpg') || this.logoPath.endsWith('.jpeg')) {
          this.logoImage = await this.doc.embedJpg(logoBytes)
        }
      } catch (e) {
        logError("Failed to load logo image", e)
      }
    }

    this.addPage()
  }

  addPage() {
    this.page = this.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    this.cursorY = PAGE_HEIGHT - MARGIN - 40 // More space for header
    this.drawHeader()
    this.drawFooter()
  }

  checkPageBreak(heightNeeded: number) {
    if (this.cursorY - heightNeeded < MARGIN + 40) { // Footer margin
      this.addPage()
    }
  }

  drawHeader() {
    drawPageHeader(this)
  }

  drawFooter() {
    drawPageFooter(this)
  }

  drawSectionTitle(title: string) {
    this.checkPageBreak(50)
    this.cursorY -= 15

    // Colored Box for Section
    this.page.drawRectangle({
      x: MARGIN - 5,
      y: this.cursorY - 5,
      width: CONTENT_WIDTH + 10,
      height: 25,
      color: COLOR_SECONDARY,
    })

    this.page.drawText(sanitizePdfText(title.toUpperCase()), {
      x: MARGIN,
      y: this.cursorY + 2,
      size: 12,
      font: this.boldFont,
      color: rgb(1, 1, 1), // White text
    })

    this.cursorY -= 25
  }

  drawKeyValue(key: string, value: string | null | undefined) {
    this.checkPageBreak(18)
    const label = sanitizePdfText(key)
    const val = sanitizePdfText(value || "-")

    this.page.drawText(label + ":", {
      x: MARGIN,
      y: this.cursorY,
      size: 10,
      font: this.boldFont,
      color: COLOR_TEXT_LIGHT,
    })

    this.page.drawText(val, {
      x: MARGIN + 140,
      y: this.cursorY,
      size: 10,
      font: this.font,
      color: COLOR_TEXT,
    })

    this.cursorY -= 18
  }

  drawTable(headers: string[], rows: string[][], colWidths: number[]) {
    drawPdfTable(this, headers, rows, colWidths)
  }

  addLegalPage() {
    drawLegalPage(this)
  }
}


export { formatPdfDate } from "./pdf/text"
