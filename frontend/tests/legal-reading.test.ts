import assert from "node:assert/strict"
import test from "node:test"
import { PDFDocument } from "pdf-lib"
import { LEGAL_DOCUMENTS } from "../lib/legal/documents"
import { legalPdf } from "../lib/legal/pdf"
import { SHORT } from "../lib/legal/short"

test("every section of terms and privacy policy has a short sentence, and none is left over", () => {
  for (const id of ["terms", "privacy"] as const) for (const lang of ["de", "en"] as const) assert.deepEqual(Object.keys(SHORT[id]).sort(), LEGAL_DOCUMENTS[id][lang].sections.map((section) => section.id).sort(), id)
})

test("every legal text can be saved as PDF in both languages", async () => {
  for (const [id, set] of Object.entries(LEGAL_DOCUMENTS)) for (const lang of ["de", "en"] as const) {
    const pdf = await PDFDocument.load(await legalPdf(set[lang], lang, "Stand: heute", "example.org"))
    assert.ok(pdf.getPageCount() >= 1, id)
    assert.match(pdf.getTitle() ?? "", /VectoBeat/)
  }
})
