/** What was bought. */
import { rgb } from "pdf-lib"
import { MARGIN_X, type Sheet } from "./sheet"
import type { Invoice } from "./stripe"

/** What was bought. Returns where the totals start. */
export const drawItems = (sheet: Sheet, { lineItems, total }: Invoice, tableTop: number, vatLabel: string) => {
  const { page, palette, boldFont, getFont, drawText, wrapText, drawWrappedText, say, formatCurrency } = sheet
  drawText(say({ en: "Services", de: "Leistungen" }), MARGIN_X, tableTop + 10, { font: "bold", size: 14 })
  const tableHeaders = [
    { label: say({ en: "Description", de: "Beschreibung" }), width: 199 },
    { label: say({ en: "Quantity", de: "Menge" }), width: 60, align: "right" as const },
    { label: say({ en: "Unit price", de: "Einzelpreis" }), width: 85, align: "right" as const },
    { label: say({ en: "VAT", de: "USt." }), width: 60, align: "right" as const },
    { label: say({ en: "Total", de: "Gesamt" }), width: 95, align: "right" as const },
  ]
  const tableWidth = tableHeaders.reduce((sum, col) => sum + col.width, 0)
  const tableStartX = MARGIN_X

  page.drawRectangle({
    x: tableStartX,
    y: tableTop - 18,
    width: tableWidth,
    height: 24,
    color: palette.secondaryAccent,
  })
  let columnCursor = tableStartX
  tableHeaders.forEach((col) => {
    const padding = col.align === "right" ? col.width - 6 - boldFont.widthOfTextAtSize(col.label, 10) : 6
    drawText(col.label, columnCursor + padding, tableTop - 5, {
      size: 10,
      font: "bold",
      color: rgb(1, 1, 1),
    })
    columnCursor += col.width
  })

  const defaultDescription = say({ en: "VectoBeat subscription", de: "VectoBeat-Abo" })
  const items = lineItems.length
    ? lineItems.map((item) => ({ ...item, description: item.description || defaultDescription }))
    : [
        {
          description: defaultDescription,
          quantity: 1,
          unitAmount: total,
          totalAmount: total,
        },
      ]

  let currentY = tableTop - 42
  items.forEach((item, index) => {
    const rowColor = index % 2 === 0 ? palette.rowAlt : rgb(1, 1, 1)
    const rowHeight = Math.max(32, wrapText(item.description, tableHeaders[0].width - 12, 10).length * 14 + 12)
    page.drawRectangle({
      x: tableStartX,
      y: currentY - rowHeight + 6,
      width: tableWidth,
      height: rowHeight - 6,
      color: rowColor,
    })

    let cursor = tableStartX
    drawWrappedText(item.description, cursor + 6, currentY - 4, tableHeaders[0].width - 12, 10)
    cursor += tableHeaders[0].width

    const rowValues = [
      String(item.quantity ?? 1),
      formatCurrency(item.unitAmount ?? 0),
      vatLabel,
      formatCurrency(item.totalAmount ?? 0),
    ]

    rowValues.forEach((value, idx) => {
      const col = tableHeaders[idx + 1]
      const textWidth = getFont("regular").widthOfTextAtSize(value, 10)
      const textX = col.align === "right" ? cursor + col.width - textWidth - 6 : cursor + 6
      drawText(value, textX, currentY - 4, { size: 10 })
      cursor += col.width
    })

    currentY -= rowHeight
  })

  return { totalsY: currentY - 10, tableWidth }
}

export const vatOf = ({ subtotal, taxAmount }: Invoice, locale: string) => {
  const vatRate =
    subtotal > 0 && taxAmount > 0 ? Math.round((taxAmount / subtotal) * 1000) / 10 : taxAmount > 0 ? 19 : 0
  const vatLabel = vatRate
    ? `${vatRate.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
    : "-"

  return vatLabel
}
