"use client"

import { useDeferredValue, useState } from "react"
import Link from "next/link"
import { ArrowRight, Search } from "lucide-react"
import { useLocale, useText } from "@/lib/ui-language"

type Entry = { slug: string; name: string; tile: string; words: string }

/** Two short ways through a long page: type what the bot should do, or jump to a chapter. */
export function FunctionFinder({ entries, chapters }: { entries: Entry[]; chapters: Array<{ id: string; title: string }> }) {
  const text = useText()
  const locale = useLocale()
  const [words, setWords] = useState("")
  const wanted = useDeferredValue(words).trim().toLocaleLowerCase(locale).split(/\s+/).filter(Boolean)
  const hits = wanted.length ? entries.filter((entry) => wanted.every((word) => entry.words.toLocaleLowerCase(locale).includes(word))) : []
  return (
    <search className="wrap block pb-14 md:pb-20">
      <label className="relative block max-w-2xl">
        <span className="sr-only">{text({ en: "Search the functions", de: "Funktionen durchsuchen" })}</span>
        <Search aria-hidden size={22} className="absolute left-4 top-1/2 -translate-y-1/2 opacity-60" />
        <input type="search" value={words} onChange={(event) => setWords(event.target.value)} placeholder={text({ en: "What should the bot do?", de: "Was soll der Bot können?" })} className="field min-h-14 w-full pl-12 pr-4 text-xl" />
      </label>
      <p role="status" className="sr-only">{wanted.length > 0 && (hits.length === 1 ? text({ en: "1 function", de: "1 Funktion" }) : text({ en: `${hits.length} functions`, de: `${hits.length} Funktionen` }))}</p>
      {wanted.length === 0 ? (
        <nav aria-label={text({ en: "Chapters", de: "Kapitel" })} className="mt-4 flex flex-wrap gap-2.5">
          {chapters.map((chapter) => <a key={chapter.id} href={`#${chapter.id}`} className="btn btn-line">{chapter.title}</a>)}
        </nav>
      ) : hits.length === 0 ? (
        <p className="mt-5 max-w-[52ch] text-lg">
          {text({ en: "Nothing by that name. ", de: "Unter diesem Namen gibt es nichts. " })}
          <Link href="/ideas" className="text-primary underline underline-offset-4">{text({ en: "Suggest it to us.", de: "Schlag es uns vor." })}</Link>
        </p>
      ) : (
        <ul className="mt-4 max-w-2xl divide-y divide-border border-y border-border">
          {hits.map((entry) => (
            <li key={entry.slug}>
              <Link href={`/features/${entry.slug}`} className="group flex items-center justify-between gap-5 py-3.5">
                <span className="min-w-0">
                  <span className="font-display block text-xl font-extrabold group-hover:text-primary">{entry.name}</span>
                  <span className="mt-0.5 block text-foreground/75">{entry.tile}</span>
                </span>
                <ArrowRight aria-hidden size={20} className="shrink-0 text-primary" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </search>
  )
}
