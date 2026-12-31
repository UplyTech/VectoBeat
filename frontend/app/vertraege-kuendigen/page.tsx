import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { resolveLegalLanguage } from "@/components/legal/legal-document"
import { ContractCancellationForm } from "@/components/contract-cancellation-form"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export const metadata = buildPageMetadata({
  title: "Verträge hier kündigen | VectoBeat",
  description: "Bezahlte Pläne von VectoBeat kündigen, auch ohne Anmeldung, mit sofortiger Bestätigung per E-Mail.",
  path: "/vertraege-kuendigen",
  noindex: true,
})

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** § 312k BGB: cancellation button and confirmation page, no sign-in needed. */
export default async function ContractCancellationPage({ searchParams }: PageProps) {
  // Without ?lang= the page follows the language of the website.
  const wanted = (await searchParams).lang
  const lang = wanted ? resolveLegalLanguage(wanted) : (await getText()).language === "de" ? "de" : "en"
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main lang={lang}>
        <ContractCancellationForm language={lang} />
      </main>
      <Footer />
    </div>
  )
}
