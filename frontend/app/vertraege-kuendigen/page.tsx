import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { resolveLegalLanguage } from "@/components/legal/legal-document"
import { ContractCancellationForm } from "@/components/contract-cancellation-form"
import { buildPageMetadata } from "@/lib/seo"

export const metadata = buildPageMetadata({
  title: "Verträge hier kündigen | VectoBeat",
  description: "Bezahlte Pläne von VectoBeat kündigen, auch ohne Anmeldung, mit sofortiger Bestätigung per E-Mail.",
  path: "/vertraege-kuendigen",
  noindex: true,
})

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** § 312k BGB: cancellation button and confirmation page, no sign-in needed. */
export default async function ContractCancellationPage({ searchParams }: PageProps) {
  const lang = resolveLegalLanguage((await searchParams).lang)
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main lang={lang} className="w-full px-4 pt-32 pb-20">
        <ContractCancellationForm language={lang} />
      </main>
      <Footer />
    </div>
  )
}
