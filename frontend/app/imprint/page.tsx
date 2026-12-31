import { LegalDocumentPage, resolveLegalLanguage } from "@/components/legal/legal-document"
import { imprint } from "@/lib/legal/imprint"
import { buildPageMetadata } from "@/lib/seo"

export const metadata = buildPageMetadata({
  title: "Impressum | VectoBeat",
  description: "Impressum und Anbieterkennzeichnung von VectoBeat, einem Projekt von UplyTech.",
  path: "/imprint",
  noindex: true,
})

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function ImprintPage({ searchParams }: PageProps) {
  const lang = resolveLegalLanguage((await searchParams).lang)
  return <LegalDocumentPage documents={imprint} lang={lang} path="/imprint" pdf="imprint" />
}
