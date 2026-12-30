import { LegalDocumentPage, resolveLegalLanguage } from "@/components/legal/legal-document"
import { withdrawal } from "@/lib/legal/withdrawal"
import { buildPageMetadata } from "@/lib/seo"

export const metadata = buildPageMetadata({
  title: "Widerrufsbelehrung | VectoBeat",
  description: "Widerrufsbelehrung und Muster-Widerrufsformular für bezahlte Pläne von VectoBeat.",
  path: "/widerrufsbelehrung",
  noindex: true,
})

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function WithdrawalPage({ searchParams }: PageProps) {
  const lang = resolveLegalLanguage((await searchParams).lang)
  return <LegalDocumentPage documents={withdrawal} lang={lang} path="/widerrufsbelehrung" pdf="withdrawal" />
}
