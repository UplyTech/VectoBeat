/** One version. */
import type { PageText } from "@/lib/ui-language-server"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import type { ChangelogEntry } from "@/lib/changelog"
import { KINDS, extractAndLinkCommits } from "./lines"

/** So many versions are open from the start, the older ones wait folded. */
const OPEN_VERSIONS = 3

export const VersionNotes = ({ release, index, dateOf, lines, text, upkeep, url }: {
  release: ChangelogEntry
  index: number
  dateOf: (value: string) => string
  lines: { text: string; type: string }[]
  text: PageText
  upkeep: { text: string; type: string }[]
  url: string | null
}) => (
  <details open={index < OPEN_VERSIONS} className="group/version mb-3 bg-card sm:mb-5">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-5 p-5 sm:px-9 sm:py-7">
      <h2 className="min-w-0 wrap-break-word text-2xl font-extrabold sm:text-3xl">
        {release.title}
        <span className="mt-1.5 block font-sans text-base font-normal tracking-normal text-foreground/70">
          {release.publishedAt && dateOf(release.publishedAt)}
          {lines.length > 0 && <span className="group-open/version:hidden">{text({ en: `, ${lines.length} ${lines.length === 1 ? "change" : "changes"}`, de: `, ${lines.length} ${lines.length === 1 ? "Änderung" : "Änderungen"}` })}</span>}
        </span>
      </h2>
      <ChevronDown aria-hidden size={26} className="shrink-0 text-primary transition-transform duration-200 group-open/version:rotate-180" />
    </summary>
    <div className="grid gap-7 px-5 pb-6 sm:px-9 sm:pb-9">
      {KINDS.map((kind) => {
        const own = lines.filter((change) => change.type === kind.type)
        return own.length === 0 ? null : (
          <section key={kind.type} className="grid gap-x-8 gap-y-2 sm:grid-cols-[7rem_minmax(0,1fr)]">
            <h3 className={`font-sans text-lg font-semibold ${kind.tone}`}>{text(kind.label)}</h3>
            <ul className="space-y-2">
              {own.map((change) => <li key={change.text} className="max-w-[72ch] break-words text-lg text-foreground/85">{extractAndLinkCommits(change.text)}</li>)}
            </ul>
          </section>
        )
      })}
      {lines.length === 0 && <p className="text-lg text-foreground/70">{text({ en: "Maintenance without separate notes.", de: "Wartung ohne eigene Notizen." })}</p>}
      <div className="flex flex-wrap items-start gap-x-8 gap-y-1">
        {upkeep.length > 0 && (
          <details className="group/upkeep min-w-0">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-foreground/75 hover:text-foreground">
              <ChevronDown aria-hidden size={18} className="transition-transform group-open/upkeep:rotate-180" />
              {text({ en: `${upkeep.length} ${upkeep.length === 1 ? "change" : "changes"} under the hood`, de: `${upkeep.length} ${upkeep.length === 1 ? "Änderung" : "Änderungen"} unter der Haube` })}
            </summary>
            <ul className="mt-2 space-y-1.5 text-foreground/70">
              {upkeep.map((change) => <li key={change.text} className="break-words">{extractAndLinkCommits(change.text)}</li>)}
            </ul>
          </details>
        )}
        {url && (
          <Link href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
            {text({ en: "This version on GitHub", de: "Diese Version auf GitHub" })}
          </Link>
        )}
      </div>
    </div>
  </details>
)
