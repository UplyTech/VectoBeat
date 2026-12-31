"use client"

import { useDeferredValue, useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, ChevronDown, Search } from "lucide-react"
import type { Term } from "@/lib/glossary"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const GROUPS = [
  { id: "discord", name: { en: "Discord", de: "Discord" } },
  { id: "music", name: { en: "Music", de: "Musik" } },
  { id: "bot", name: { en: "Bot and Control Panel", de: "Bot und Control Panel" } },
] as const

/** All words from A to Z, with a search that also looks into the explanations. */
export function Dictionary({ terms }: { terms: Term[] }) {
  const text = useText()
  const locale = useLocale()
  const [words, setWords] = useState("")
  const [group, setGroup] = useState<string | null>(null)
  /** Words that are open on a phone. On a larger screen everything is there anyway. */
  const [open, setOpen] = useState<string[]>([])
  const wanted = useDeferredValue(words).trim().toLocaleLowerCase(locale)
  const names = new Map(terms.map((term) => [term.id, text(term.term)]))
  const hits = terms
    .filter((term) => (!group || term.group === group) && (!wanted || [term.term, term.short, term.more].some((part) => part && text(part).toLocaleLowerCase(locale).includes(wanted))))
    .sort((a, b) => names.get(a.id)!.localeCompare(names.get(b.id)!, locale))
  const letters = [...new Set(hits.map((term) => first(names.get(term.id)!)))]

  // A link to a word also works when a filter hides it.
  useEffect(() => {
    const show = () => {
      const id = window.location.hash.slice(1)
      if (!terms.some((term) => term.id === id)) return
      setWords("")
      setGroup(null)
      setOpen((ids) => [...ids, id])
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 60)
    }
    show()
    window.addEventListener("hashchange", show)
    return () => window.removeEventListener("hashchange", show)
  }, [terms])

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1 basis-72">
          <span className="sr-only">{text({ en: "Search for a word", de: "Wort suchen" })}</span>
          <Search aria-hidden size={22} className="absolute left-4 top-1/2 -translate-y-1/2 opacity-60" />
          <input type="search" value={words} onChange={(event) => setWords(event.target.value)} placeholder={text({ en: "Shard, drop, BPM …", de: "Shard, Drop, BPM …" })} className="field min-h-14 w-full pl-12 pr-4 text-xl" />
        </label>
        <div role="group" aria-label={text({ en: "Topic", de: "Thema" })} className="flex flex-wrap gap-2">
          {GROUPS.map((entry) => <button key={entry.id} type="button" aria-pressed={group === entry.id} onClick={() => setGroup(group === entry.id ? null : entry.id)} className="min-h-14 rounded-lg border-2 border-border px-5 text-lg font-semibold aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-[#1a0b02]">{text(entry.name)}</button>)}
        </div>
      </div>
      {!wanted && !group && (
        <nav aria-label={text({ en: "Letters", de: "Buchstaben" })} className="mt-7 flex flex-wrap gap-x-1 gap-y-1">
          {letters.map((letter) => <a key={letter} href={`#letter-${letter}`} className="font-display grid size-11 place-items-center text-2xl font-extrabold hover:bg-primary hover:text-[#1a0b02]">{letter}</a>)}
        </nav>
      )}
      <p role="status" className="sr-only">{text({ en: `${hits.length} words`, de: `${hits.length} Wörter` })}</p>
      {hits.length === 0 && <p className="mt-12 max-w-[46ch] text-xl">{text({ en: "This word is not in here yet. Ask for it in the forum, then we add it.", de: "Dieses Wort steht hier noch nicht. Frag im Forum danach, dann nehmen wir es auf." })}</p>}
      {letters.map((letter) => (
        <section key={letter} id={`letter-${letter}`} aria-label={letter} className="grid scroll-mt-20 gap-x-8 gap-y-4 pt-14 md:grid-cols-[7rem_minmax(0,1fr)]">
          <p aria-hidden className="font-display text-7xl font-extrabold leading-none text-[#ff8a1e] md:text-8xl">{letter}</p>
          <dl className="gap-x-12 lg:columns-2">
            {hits.filter((term) => first(names.get(term.id)!) === letter).map((term) => (
              <div key={term.id} id={term.id} className="mb-5 scroll-mt-28 sm:mb-9 break-inside-avoid target:bg-[#4a2494] target:outline-8 target:outline-[#4a2494]">
                <dt className="font-display text-2xl font-extrabold sm:text-3xl">{names.get(term.id)}</dt>
                <dd className="mt-1.5 text-lg leading-relaxed">
                  <p>{text(term.short)}</p>
                  {term.more && <p className={cn("mt-2", !open.includes(term.id) && "max-sm:hidden")}>{text(term.more)}</p>}
                  {!open.includes(term.id) && (
                    <button type="button" onClick={() => setOpen((ids) => [...ids, term.id])} aria-label={text({ en: `More about ${names.get(term.id)}`, de: `Mehr zu ${names.get(term.id)}` })} className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary sm:hidden">
                      {text({ en: "More", de: "Mehr" })} <ChevronDown aria-hidden size={18} />
                    </button>
                  )}
                  <p className={cn("mt-2 flex flex-wrap gap-x-5 gap-y-1", !open.includes(term.id) && "max-sm:hidden")}>
                    {term.see.filter((id) => names.has(id)).map((id) => <a key={id} href={`#${id}`} className="font-semibold text-primary underline underline-offset-4">{names.get(id)}</a>)}
                    {term.link && <Link href={term.link} className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-4">{text({ en: "Show me", de: "Zeig es mir" })} <ArrowRight aria-hidden size={17} /></Link>}
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  )
}

const first = (word: string) => {
  const letter = word.normalize("NFD")[0].toUpperCase()
  return /[A-Z]/.test(letter) ? letter : "#"
}
