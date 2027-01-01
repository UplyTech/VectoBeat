/** The top of every page. */
import { pick } from "../i18n/translate"
import { PAGE_HEIGHT, MARGIN, PAGE_WIDTH, COLOR_PRIMARY, COLOR_SECONDARY, COLOR_TEXT_LIGHT } from "./layout"
import { sanitizePdfText, formatPdfDate } from "./text"
import type { PdfGenerator } from "../pdf-generator"

export const drawPageHeader = (pdf: PdfGenerator) => {
  const headerY = PAGE_HEIGHT - MARGIN + 10

  // Draw Logo if available
  let textX = MARGIN
  if (pdf.logoImage) {
    const logoSize = 32
    pdf.page.drawImage(pdf.logoImage, {
      x: MARGIN,
      y: headerY - 7, // Visual alignment correction
      width: logoSize,
      height: logoSize,
    })
    textX += logoSize + 8
  }

  // Branding Text
  pdf.page.drawText("VectoBeat", {
    x: textX,
    y: headerY,
    size: 18,
    font: pdf.boldFont,
    color: COLOR_PRIMARY,
  })

  // Right side header info
  const heading = sanitizePdfText(pick({ en: "DATA EXPORT", de: "DATENEXPORT" }, pdf.language))
  pdf.page.drawText(heading, {
    x: PAGE_WIDTH - MARGIN - pdf.boldFont.widthOfTextAtSize(heading, 18),
    y: headerY,
    size: 18,
    font: pdf.boldFont,
    color: COLOR_SECONDARY,
  })

  const now = formatPdfDate(new Date(), pdf.language)
  const created = sanitizePdfText(pick({ en: `Created: ${now}`, de: `Erstellt: ${now}` }, pdf.language))
  pdf.page.drawText(created, {
    x: PAGE_WIDTH - MARGIN - pdf.font.widthOfTextAtSize(created, 8),
    y: headerY - 15,
    size: 8,
    font: pdf.font,
    color: COLOR_TEXT_LIGHT,
  })

  // Divider
  pdf.page.drawLine({
    start: { x: MARGIN, y: headerY - 30 },
    end: { x: PAGE_WIDTH - MARGIN, y: headerY - 30 },
    thickness: 2,
    color: COLOR_PRIMARY,
  })
}
