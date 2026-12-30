import { LegalDocumentPage, resolveLegalLanguage } from "@/components/legal/legal-document"
import { terms } from "@/lib/legal/terms"
import { buildPageMetadata } from "@/lib/seo"

export const metadata = buildPageMetadata({
  title: "AGB | VectoBeat",
  description: "Allgemeine Geschäftsbedingungen für den Discord-Bot VectoBeat und das Panel.",
  path: "/terms",
  noindex: true,
})

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function TermsPage({ searchParams }: PageProps) {
  const lang = resolveLegalLanguage((await searchParams).lang)
  return <LegalDocumentPage documents={terms} lang={lang} path="/terms" pdf="terms" />
}
