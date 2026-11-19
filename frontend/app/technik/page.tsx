import { LegalDocumentPage, resolveLegalLanguage } from "@/components/legal/legal-document"
import { technology } from "@/lib/legal/technology"
import { buildPageMetadata } from "@/lib/seo"

export const metadata = buildPageMetadata({
  title: "Technik, die wir nutzen | VectoBeat",
  description: "Dienste und Open-Source-Projekte, mit denen VectoBeat betrieben wird.",
  path: "/technik",
})

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function TechnologyPage({ searchParams }: PageProps) {
  const lang = resolveLegalLanguage((await searchParams).lang)
  return <LegalDocumentPage documents={technology} lang={lang} path="/technik" />
}
