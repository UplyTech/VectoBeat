/** The top, the addresses and the cards. */
import { rgb } from "pdf-lib"
import { MARGIN_X, type Sheet } from "./sheet"
import type { Invoice } from "./stripe"
import { COMPANY, PAYMENT_STATUS } from "./company"

/** Logo, name and number at the top. Returns its height. */
export const drawHead = ({ page, pageWidth, pageHeight, palette, logoImage, drawText, say, displayInvoiceNumber }: Sheet) => {
  const headerHeight = 140
  page.drawRectangle({ x: 0, y: pageHeight - headerHeight, width: pageWidth, height: headerHeight, color: palette.header })
  page.drawRectangle({ x: 0, y: pageHeight - headerHeight + 18, width: pageWidth, height: 2, color: palette.accent })

  if (logoImage) {
    const scaled = logoImage.scaleToFit(60, 60)
    page.drawImage(logoImage, {
      x: MARGIN_X,
      y: pageHeight - 24 - scaled.height,
      width: scaled.width,
      height: scaled.height,
    })
  }

  drawText("VectoBeat", MARGIN_X + (logoImage ? 70 : 0), pageHeight - 50, { size: 26, font: "bold", color: palette.accent })
  drawText(say({ en: "Music bot for Discord", de: "Musikbot für Discord" }), MARGIN_X + (logoImage ? 70 : 0), pageHeight - 70, {
    size: 11,
    color: rgb(0.8, 0.83, 0.9),
  })

  const invoiceLabelBoxWidth = 170
  page.drawRectangle({
    x: pageWidth - MARGIN_X - invoiceLabelBoxWidth,
    y: pageHeight - 84,
    width: invoiceLabelBoxWidth,
    height: 68,
    color: palette.accent,
  })
  drawText(say({ en: "Invoice", de: "Rechnung" }), pageWidth - MARGIN_X - invoiceLabelBoxWidth + 18, pageHeight - 40, {
    size: 16,
    font: "bold",
    color: palette.header,
  })
  drawText(`#${displayInvoiceNumber}`, pageWidth - MARGIN_X - invoiceLabelBoxWidth + 18, pageHeight - 62, {
    size: 10,
    color: palette.header,
  })

  return headerHeight
}

/** Who it is from and who it is for. Returns where the next part starts. */
export const drawAddresses = ({ pageWidth, pageHeight, drawText, drawWrappedText, say, country }: Sheet, { customerName, customerEmail, customerAddress }: Invoice, headerHeight: number) => {
  const addressTop = pageHeight - headerHeight - 30
  const columnWidth = (pageWidth - MARGIN_X * 2 - 40) / 2

  drawText(say({ en: "Issued by", de: "Rechnungssteller" }), MARGIN_X, addressTop, { font: "bold", size: 12 })
  const billingHeight = drawWrappedText(
    [COMPANY.name, COMPANY.line1, COMPANY.line2, COMPANY.city, country].filter(Boolean).join("\n"),
    MARGIN_X,
    addressTop - 18,
    columnWidth,
    11,
  )

  drawText(say({ en: "Billed to", de: "Rechnungsempfänger" }), MARGIN_X + columnWidth + 40, addressTop, { font: "bold", size: 12 })
  const customerAddressLines = [
    customerName || say({ en: "VectoBeat customer", de: "VectoBeat-Kunde" }),
    customerAddress?.line1,
    customerAddress?.line2,
    [customerAddress?.postal_code, customerAddress?.city].filter(Boolean).join(" "),
    customerAddress?.country,
    customerEmail,
  ].filter(Boolean) as string[]
  const shippingHeight = drawWrappedText(
    customerAddressLines.join("\n"),
    MARGIN_X + columnWidth + 40,
    addressTop - 18,
    columnWidth,
    11,
  )

  const addressBlockHeight = Math.max(billingHeight, shippingHeight) + 30

  return addressTop - addressBlockHeight
}

export const drawCards = ({ page, pageWidth, palette, drawText, say, formatDay, displayCustomerId }: Sheet, { issueDate, dueDate, paymentStatus }: Invoice, summaryTop: number) => {
  drawText(say({ en: "Summary", de: "Übersicht" }), MARGIN_X, summaryTop, { font: "bold", size: 14 })
  const summaryCards = [
    { label: say({ en: "Invoice date", de: "Rechnungsdatum" }), value: formatDay(issueDate) },
    { label: say({ en: "Due date", de: "Fällig am" }), value: formatDay(dueDate) },
    { label: say({ en: "Customer ID", de: "Kundennummer" }), value: displayCustomerId || "-" },
    {
      label: say({ en: "Status", de: "Status" }),
      value: PAYMENT_STATUS[paymentStatus || "open"] ? say(PAYMENT_STATUS[paymentStatus || "open"]) : String(paymentStatus).toUpperCase(),
      highlight: paymentStatus === "paid",
    },
  ]
  const cardWidth = (pageWidth - MARGIN_X * 2 - 30) / 4
  summaryCards.forEach((card, index) => {
    const x = MARGIN_X + index * (cardWidth + 10)
    page.drawRectangle({ x, y: summaryTop - 60, width: cardWidth, height: 55, color: palette.background })
    page.drawRectangle({ x, y: summaryTop - 60, width: cardWidth, height: 55, borderColor: palette.border, borderWidth: 0.5 })
    drawText(card.label, x + 10, summaryTop - 25, { size: 9, color: palette.muted })
    const colorOverride = card.highlight ? palette.secondaryAccent : palette.text
    drawText(card.value, x + 10, summaryTop - 40, { font: "bold", size: 12, color: colorOverride })
  })
}
