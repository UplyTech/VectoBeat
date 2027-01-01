"use client"

/** The sentence and what stands around it. */
import type { TextRow } from "@/lib/translations"
import { REPOSITORY_URL } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"

export type DeskLanguage = { code: string; name: string; done: number; total: number }
export type List = { texts: TextRow[]; total: number; page: number; pages: number }
export type State = "open" | "draft" | "all"

const HOLE = /(\{[^{}]*\})/g

/** Where a sentence stands: the page, and what is above and below it there. */
export function Surroundings({ row }: { row: TextRow }) {
  const text = useText()
  if (!row.places.length && !row.near.length) return null
  return (
    <details className="mt-4 max-w-[72ch] text-foreground/70">
      <summary className="min-h-9 cursor-pointer font-medium text-foreground/80 hover:text-foreground">{text({ en: "Where does this stand?", de: "Wo steht das?" })}</summary>
      <ul className="mt-1 space-y-1">
        {row.places.map((place) => (
          <li key={place.file} className="break-words">
            {place.page ? (
              <a href={place.page} target="_blank" className="text-primary underline underline-offset-4">{text({ en: `Page ${place.page}`, de: `Seite ${place.page}` })}</a>
            ) : (
              <a href={`${REPOSITORY_URL}/blob/main/${place.file}`} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-[0.92em] underline underline-offset-4">{place.file}</a>
            )}
          </li>
        ))}
      </ul>
      {row.near.length > 0 && (
        <>
          <p className="mt-3">{text({ en: "Right next to it:", de: "Direkt daneben:" })}</p>
          <ul lang="en" className="mt-1 space-y-1 border-l-2 border-border pl-4">{row.near.map((words) => <li key={words} className="break-words">{words}</li>)}</ul>
        </>
      )}
    </details>
  )
}

/** The English original. What VectoBeat fills in is marked, and of a command name the word that is asked for. */
export function Original({ row }: { row: TextRow }) {
  const text = useText()
  const mark = "rounded bg-secondary/35 px-1.5 font-mono text-[0.85em]"
  if (row.kind === "name") {
    const end = row.text.endsWith(":") ? row.text.length - 1 : row.text.length
    const start = Math.max(row.text.lastIndexOf(" ") + 1, /^[/!]/.test(row.text) ? 1 : 0)
    const [before, word, after] = [row.text.slice(0, start), row.text.slice(start, end), row.text.slice(end)]
    return (
      <>
        <p lang="en" className="mt-2 break-words font-mono text-2xl font-semibold"><span className="text-foreground/55">{before}</span>{word}<span className="text-foreground/55">{after}</span></p>
        {row.about && <p className="mt-2 max-w-[60ch] text-lg text-foreground/80">{text({ en: "What it does: ", de: "Was er macht: " })}<span lang="en">{row.about}</span></p>}
      </>
    )
  }
  return <p lang="en" className="mt-2 max-w-[60ch] whitespace-pre-wrap break-words text-2xl font-semibold leading-snug">{row.text.split(HOLE).map((piece, index) => (index % 2 ? <code key={index} className={mark}>{piece}</code> : piece))}</p>
}
