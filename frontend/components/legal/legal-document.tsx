import Link from "next/link"
import type { ReactNode } from "react"
import { LegalContents } from "./contents"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { formatLegalDate, resolveLegalLanguage, UPDATED } from "@/lib/legal/date"
import type { LegalDocumentId } from "@/lib/legal/documents"
import { tokenizeInline } from "@/lib/legal/inline"
import { SHORT } from "@/lib/legal/short"
import { cn } from "@/lib/utils"
import type { LegalBlock, LegalDocumentSet, LegalLanguage } from "@/lib/legal/types"

export { formatLegalDate, resolveLegalLanguage }

const Inline = ({ text }: { text: string }) => {
  const nodes: ReactNode[] = []
  text.split("\n").forEach((line, lineIndex) => {
    if (lineIndex > 0) nodes.push(<br key={`br-${lineIndex}`} />)
    tokenizeInline(line).forEach((token, index) => {
      const key = `${lineIndex}-${index}`
      if (token.kind === "text") nodes.push(token.value)
      else if (token.kind === "bold") nodes.push(<strong key={key}>{token.value}</strong>)
      else if (token.kind === "open")
        nodes.push(
          <mark key={key} data-legal-open="true" className="rounded bg-amber-300 px-1 font-semibold text-black">
            {token.value}
          </mark>,
        )
      else if (token.href.startsWith("/"))
        nodes.push(
          <Link key={key} href={token.href} className="text-primary underline underline-offset-2 hover:no-underline">
            {token.label}
          </Link>,
        )
      else
        nodes.push(
          <a
            key={key}
            href={token.href}
            className="text-primary underline underline-offset-2 hover:no-underline"
            {...(token.href.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {token.label}
          </a>,
        )
    })
  })
  return <>{nodes}</>
}

const Block = ({ block }: { block: LegalBlock }) => {
  if (block.type === "p")
    return (
      <p className="leading-relaxed text-foreground/80">
        <Inline text={block.text} />
      </p>
    )
  if (block.type === "ul")
    return (
      <ul className="list-disc space-y-2 pl-6 leading-relaxed text-foreground/80">
        {block.items.map((item, index) => (
          <li key={index}>
            <Inline text={item} />
          </li>
        ))}
      </ul>
    )
  return (
    <div tabIndex={0} role="group" aria-label={block.head.join(", ")} className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm text-foreground/80">
        <thead>
          <tr>
            {block.head.map((cell) => (
              <th key={cell} scope="col" className="border-b border-border px-3 py-2 font-semibold text-foreground">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="align-top">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="border-b border-border/50 px-3 py-2">
                  <Inline text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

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
