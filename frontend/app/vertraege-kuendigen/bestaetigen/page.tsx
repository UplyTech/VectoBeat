import { redirect } from "next/navigation"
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
  // Links sent before review N4 carry the token in the query: never pass it on.
  referrer: "no-referrer" as const,
}

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/

/**
 * GET of the link from the cancellation mail: shows only the button and
 * changes nothing (mail scanners and link previews fetch links). The token
 * is in the fragment (#token=…) and read in the browser. Links sent before
 * review N4 still have ?token=…; they are redirected once to the fragment
 * form, so the token leaves the URL. The cancellation happens on the POST in
 * app/api/contract-cancellation/confirm.
 */
export default async function CancellationConfirmPage({ searchParams }: PageProps) {
  const params = await searchParams
  const lang = resolveLegalLanguage(params.lang)
  const legacy = typeof params.token === "string" ? params.token : ""
  if (legacy) {
    const base = `/vertraege-kuendigen/bestaetigen${lang === "en" ? "?lang=en" : ""}`
    redirect(TOKEN_FORMAT.test(legacy) ? `${base}#token=${legacy}` : base)
  }
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main lang={lang} className="w-full px-4 pt-32 pb-20">
        <CancellationConfirmButton language={lang} />
      </main>
      <Footer />
    </div>
  )
}
