import { LegalDocumentPage, resolveLegalLanguage } from "@/components/legal/legal-document"
import { privacy } from "@/lib/legal/privacy"
import { buildPageMetadata } from "@/lib/seo"

export const metadata = buildPageMetadata({
  title: "Datenschutzerklärung | VectoBeat",
  description: "Wie VectoBeat personenbezogene Daten in Website, Panel und Discord-Bot verarbeitet.",
  path: "/privacy",
  noindex: true,
})

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function PrivacyPage({ searchParams }: PageProps) {
  const lang = resolveLegalLanguage((await searchParams).lang)
  return <LegalDocumentPage documents={privacy} lang={lang} path="/privacy" pdf="privacy" />
}
