import { NextResponse, type NextRequest } from "next/server"
import { formatLegalDate, resolveLegalLanguage, UPDATED } from "@/lib/legal/date"
import { LEGAL_DOCUMENTS, type LegalDocumentId } from "@/lib/legal/documents"
import { legalPdf } from "@/lib/legal/pdf"
import { siteUrl } from "@/lib/seo"

/** A legal text to keep: always the version that is on the website now. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ document: string }> }) {
  const { document } = await params
  if (!Object.hasOwn(LEGAL_DOCUMENTS, document)) return NextResponse.json({ error: "not_found" }, { status: 404 })
  const lang = resolveLegalLanguage(request.nextUrl.searchParams.get("lang") ?? undefined)
  const doc = LEGAL_DOCUMENTS[document as LegalDocumentId][lang]
  const pdf = await legalPdf(doc, lang, `${UPDATED[lang]}: ${formatLegalDate(doc.updated, lang)}`, new URL(siteUrl).host)
  return new NextResponse(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="vectobeat-${document}-${lang}-${doc.updated}.pdf"`, "Cache-Control": "public, max-age=3600" },
  })
}
