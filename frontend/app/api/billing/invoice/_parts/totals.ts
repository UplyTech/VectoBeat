/** Sums, notes and the foot. */
import { rgb } from "pdf-lib"
import { MARGIN_X, type Sheet } from "./sheet"
import type { Invoice } from "./stripe"
import { COMPANY } from "./company"

export const drawTotals = ({ page, palette, getFont, drawText, say, formatCurrency }: Sheet, { subtotal, taxAmount, total }: Invoice, { totalsY, tableWidth }: { totalsY: number; tableWidth: number }, vatLabel: string) => {
  const tableStartX = MARGIN_X
  const totalsBoxWidth = 230
  page.drawRectangle({
    x: tableStartX + tableWidth - totalsBoxWidth,
    y: totalsY - 90,
    width: totalsBoxWidth,
    height: 90,
    color: palette.background,
    borderColor: palette.border,
    borderWidth: 0.6,
  })

  const totalRows = [
    { label: say({ en: "Subtotal", de: "Zwischensumme" }), value: formatCurrency(subtotal) },
    { label: say({ en: `VAT (${vatLabel})`, de: `USt. (${vatLabel})` }), value: formatCurrency(taxAmount) },
    { label: say({ en: "Total amount", de: "Gesamtbetrag" }), value: formatCurrency(total), bold: true },
  ]
  totalRows.forEach((row, idx) => {
    const y = totalsY - idx * 24 - 12
    drawText(row.label, tableStartX + tableWidth - totalsBoxWidth + 12, y, { size: 10, color: palette.muted })
    const valueWidth = getFont(row.bold ? "bold" : "regular").widthOfTextAtSize(row.value, row.bold ? 12 : 11)
    drawText(row.value, tableStartX + tableWidth - 12 - valueWidth, y, {
      size: row.bold ? 12 : 11,
      font: row.bold ? "bold" : "regular",
      color: row.bold ? palette.secondaryAccent : palette.text,
    })
  })
}

export const drawNotes = ({ pageWidth, drawText, drawWrappedText, say, displayInvoiceNumber, displayCustomerId }: Sheet, totalsY: number) => {
  const noteY = totalsY - 130
  drawText(say({ en: "Payment and notes", de: "Zahlung und Hinweise" }), MARGIN_X, noteY, { font: "bold", size: 13 })
  const customerReference = displayCustomerId || "-"
  const noteLines = say({
    en: [
      "Please settle the invoice amount within 30 days using the registered business account.",
      `Use invoice ${displayInvoiceNumber} and your customer ID ${customerReference} as the payment reference.`,
      `For questions, contact ${COMPANY.email}.`,
    ],
    de: [
      "Bitte begleiche den Rechnungsbetrag innerhalb von 30 Tagen über das hinterlegte Geschäftskonto.",
      `Gib als Verwendungszweck die Rechnung ${displayInvoiceNumber} und deine Kundennummer ${customerReference} an.`,
      `Bei Fragen schreib an ${COMPANY.email}.`,
    ],
  })
  let offset = 0
  noteLines.forEach((line) => {
    offset += drawWrappedText(line, MARGIN_X, noteY - 18 - offset, pageWidth - MARGIN_X * 2, 10)
  })
}

export const drawFoot = ({ page, pageWidth, palette, drawText, say, country }: Sheet) => {
  page.drawRectangle({ x: 0, y: 40, width: pageWidth, height: 50, color: palette.header })
  drawText(
    `${COMPANY.name} · ${COMPANY.line2} · ${COMPANY.city} · ${country}`,
    MARGIN_X,
    68,
    {
      size: 9,
      color: rgb(0.82, 0.83, 0.87),
    },
  )
  drawText(say({ en: `Email: ${COMPANY.email}`, de: `E-Mail: ${COMPANY.email}` }), MARGIN_X, 54, {
    size: 9,
    color: rgb(0.82, 0.83, 0.87),
  })
}
