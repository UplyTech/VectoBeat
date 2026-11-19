import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { resolveLegalLanguage } from "@/components/legal/legal-document"
import { CancellationConfirmButton } from "@/components/cancellation-confirm-button"
import { buildPageMetadata } from "@/lib/seo"

export const metadata = {
  ...buildPageMetadata({
    title: "Kündigung bestätigen | VectoBeat",
    description: "Kündigung zum Ende der Laufzeit bestätigen.",
    path: "/vertraege-kuendigen/bestaetigen",
    noindex: true,
  }),
  // The token is in the URL: never send it on as referrer.
  referrer: "no-referrer" as const,
}

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/**
 * GET of the link from the cancellation mail: shows only the button and
 * changes nothing (mail scanners and link previews fetch links). The
 * cancellation happens on the POST in app/api/contract-cancellation/confirm.
 */
export default async function CancellationConfirmPage({ searchParams }: PageProps) {
  const params = await searchParams
  const lang = resolveLegalLanguage(params.lang)
  const token = typeof params.token === "string" ? params.token : ""
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main lang={lang} className="w-full px-4 pt-32 pb-20">
        <CancellationConfirmButton token={token} language={lang} />
      </main>
      <Footer />
    </div>
  )
}
