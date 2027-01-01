/** Draws the whole invoice. */
import type { UiLanguage } from "@/lib/ui-language-detect"
import type { Invoice } from "./stripe"
import { openSheet, type Sheet } from "./sheet"
import { wordsFor } from "./words"
import { drawHead, drawAddresses, drawCards } from "./head"
import { vatOf, drawItems } from "./items"
import { drawTotals, drawNotes, drawFoot } from "./totals"

/** Draws the whole invoice. */
export const drawInvoice = async (invoice: Invoice, language: UiLanguage) => {
  const sheet: Sheet = { ...wordsFor(language, invoice), ...(await openSheet()) }
  const headerHeight = drawHead(sheet)
  const summaryTop = drawAddresses(sheet, invoice, headerHeight)
  drawCards(sheet, invoice, summaryTop)
  const vatLabel = vatOf(invoice, sheet.locale)
  const below = drawItems(sheet, invoice, summaryTop - 90, vatLabel)
  drawTotals(sheet, invoice, below, vatLabel)
  drawNotes(sheet, below.totalsY)
  drawFoot(sheet)
  return sheet.doc
}
