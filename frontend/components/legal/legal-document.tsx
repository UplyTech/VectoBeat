import Link from "next/link"
import { LegalContents } from "./contents"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { formatLegalDate, resolveLegalLanguage, UPDATED } from "@/lib/legal/date"
import type { LegalDocumentId } from "@/lib/legal/documents"
import { SHORT } from "@/lib/legal/short"
import { cn } from "@/lib/utils"
import type { LegalDocumentSet, LegalLanguage } from "@/lib/legal/types"
import { Block } from "./legal-document/blocks"

export { formatLegalDate, resolveLegalLanguage }

const LABELS = {
  de: { contents: "Inhalt", pdf: "Als PDF speichern", short: "Die orange markierten Sätze fassen jeden Abschnitt kurz zusammen. Es gilt der ausführliche Text darunter.", other: "English version", note: "Vorläufige Fassung: Markierte Stellen sind noch offen." },
  en: { contents: "Contents", pdf: "Save as PDF", short: "The sentences marked in orange sum up each section. The full text below them is what applies.", other: "Deutsche Fassung", note: "Preliminary version: highlighted items are still open." },
} as const

export function LegalDocumentPage({
  documents,
  lang,
  path,
  pdf,
}: {
  documents: LegalDocumentSet
  lang: LegalLanguage
  path: string
  /** Name of the text if it can be saved. */
  pdf?: LegalDocumentId
}) {
  const doc = documents[lang]
  const labels = LABELS[lang]
  const otherHref = lang === "de" ? `${path}?lang=en` : path
  const short = pdf === "terms" || pdf === "privacy" ? SHORT[pdf] : null
  const long = doc.sections.length > 6
  const hasOpenItems = JSON.stringify(doc).includes("[[OFFEN:")

  return (
    <div className="min-h-screen">
      <Navigation />
      <main lang={lang} className="w-full px-4 pt-32 pb-20">
        <div className={cn("mx-auto", long ? "grid max-w-6xl gap-x-16 gap-y-10 lg:grid-cols-[17rem_minmax(0,1fr)]" : "max-w-3xl")}>
        <article className={cn("min-w-0 space-y-10", long && "lg:order-2")}>
          <header className="space-y-3 border-b border-border pb-8">
            <h1 className="hyphens-auto wrap-break-word text-4xl font-extrabold sm:text-5xl md:text-5xl">{doc.title}</h1>
            {doc.lead ? <p className="text-foreground/70">{doc.lead}</p> : null}
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground/60">
              <span>
                {UPDATED[lang]}: {formatLegalDate(doc.updated, lang)}
              </span>
              <Link
                href={otherHref}
                hrefLang={lang === "de" ? "en" : "de"}
                lang={lang === "de" ? "en" : "de"}
                className="inline-flex min-h-6 items-center text-primary underline underline-offset-2 hover:no-underline"
              >
                {labels.other}
              </Link>
              {pdf && <a href={`/api/legal/${pdf}?lang=${lang}`} download className="inline-flex min-h-6 items-center text-primary underline underline-offset-2 hover:no-underline">{labels.pdf}</a>}
            </p>
            {short && <p className="border-l-2 border-primary pl-4 text-foreground/70">{labels.short}</p>}
            {hasOpenItems ? (
              <p role="note" className="rounded-lg border border-amber-400/60 bg-amber-300/10 px-4 py-3 text-sm text-foreground">
                {labels.note}
              </p>
            ) : null}
          </header>
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-28 space-y-4">
              <h2 id={`${section.id}-title`} className="text-2xl font-semibold">
                {section.title}
              </h2>
              {short?.[section.id] && <p className="border-l-2 border-primary pl-4 text-lg font-medium">{short[section.id][lang]}</p>}
              {section.blocks.map((block, index) => (
                <Block key={index} block={block} />
              ))}
            </section>
          ))}
        </article>
        {long && <div className="max-lg:order-first"><LegalContents label={labels.contents} sections={doc.sections.map(({ id, title }) => ({ id, title }))} /></div>}
        </div>
      </main>
      <Footer />
    </div>
  )
}
