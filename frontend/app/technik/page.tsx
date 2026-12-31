import { LegalDocumentPage, resolveLegalLanguage } from "@/components/legal/legal-document"
import { technology } from "@/lib/legal/technology"
import { buildPageMetadata } from "@/lib/seo"

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const ADDRESSES = { de: "/technik", en: "/technik?lang=en", "x-default": "/technik?lang=en" }

export async function generateMetadata({ searchParams }: PageProps) {
  const german = resolveLegalLanguage((await searchParams).lang) === "de"
  return buildPageMetadata({
    title: german ? "Technik, die wir nutzen | VectoBeat" : "The technology we use | VectoBeat",
    description: german ? "Dienste und Open-Source-Projekte, mit denen VectoBeat betrieben wird." : "Services and open source projects that VectoBeat runs on.",
    path: german ? ADDRESSES.de : ADDRESSES.en,
    language: german ? "de" : "en",
    languages: ADDRESSES,
  })
}

export default async function TechnologyPage({ searchParams }: PageProps) {
  const lang = resolveLegalLanguage((await searchParams).lang)
  return <LegalDocumentPage documents={technology} lang={lang} path="/technik" />
}
