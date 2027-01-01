/** The foot of every page. */
import { pick } from "../i18n/translate"
import { MARGIN, PAGE_WIDTH, COLOR_SECONDARY, COLOR_TEXT_LIGHT, COLOR_BORDER } from "./layout"
import { sanitizePdfText } from "./text"
import type { PdfGenerator } from "../pdf-generator"

export const drawPageFooter = (pdf: PdfGenerator) => {
  const footerY = MARGIN - 10

  // Divider
  pdf.page.drawLine({
    start: { x: MARGIN, y: footerY + 20 },
    end: { x: PAGE_WIDTH - MARGIN, y: footerY + 20 },
    thickness: 0.5,
    color: COLOR_BORDER,
  })

  // Left: Branding
  pdf.page.drawText(pick({ en: "Distributed by UplyTech | VectoBeat", de: "Vertrieben von UplyTech | VectoBeat" }, pdf.language), {
    x: MARGIN,
    y: footerY,
    size: 8,
    font: pdf.boldFont,
    color: COLOR_SECONDARY,
  })

  // Center: Legal Disclaimer
  const legalText = sanitizePdfText(
    pick({ en: "Confidential. Contains personal data.", de: "Vertraulich. Enthält persönliche Daten." }, pdf.language),
  )
  const legalWidth = pdf.font.widthOfTextAtSize(legalText, 7)
  pdf.page.drawText(legalText, {
    x: (PAGE_WIDTH - legalWidth) / 2,
    y: footerY,
    size: 7,
    font: pdf.font,
    color: COLOR_TEXT_LIGHT,
  })

  // Right: Page Number (Placeholder, updated at end usually, but simplistic here)
  const pageCount = pdf.doc.getPageCount()
  // Note: This is tricky because we don't know total pages yet during stream. 
  // We will revisit pages at the end to fill numbers if we want "Page X of Y".
  // For now, just "Page X"
  const pageLabel = sanitizePdfText(pick({ en: `Page ${pageCount}`, de: `Seite ${pageCount}` }, pdf.language))
  pdf.page.drawText(pageLabel, {
    x: PAGE_WIDTH - MARGIN - pdf.font.widthOfTextAtSize(pageLabel, 8),
    y: footerY,
    size: 8,
    font: pdf.font,
    color: COLOR_TEXT_LIGHT,
  })
}
