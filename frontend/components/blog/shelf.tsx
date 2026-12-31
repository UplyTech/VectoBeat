"use client"

import { useDeferredValue, useState } from "react"
import { Search } from "lucide-react"
import { useLocale, useText } from "@/lib/ui-language"
import { SleeveCard } from "./sleeve"
import type { ArticleCard } from "./types"
import { CATEGORY_WORDS } from "./words"

const STEP = 15
/** With fewer articles than this you see them all anyway. */
const SEARCH_FROM = 10

/** All articles as records on wooden boards, sorted by what they are about. */
export function Shelf({ articles }: { articles: ArticleCard[] }) {
  const text = useText()
  const locale = useLocale()
  const [wanted, setWanted] = useState<string | null>(null)
  const [shown, setShown] = useState(STEP)
  const [words, setWords] = useState("")
  const looked = useDeferredValue(words).trim().toLocaleLowerCase(locale)
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" })
  const known = [...new Set(articles.map((article) => article.category))].filter((id) => CATEGORY_WORDS[id])
  const chosen = articles.filter((article) => (!wanted || article.category === wanted) && (!looked || `${article.title} ${article.excerpt}`.toLocaleLowerCase(locale).includes(looked)))
  const pick = (id: string | null) => {
    setWanted(id)
    setShown(STEP)
  }
  return (
    <>
      {articles.length >= SEARCH_FROM && (
        <label className="relative mt-7 block max-w-xl">
          <span className="sr-only">{text({ en: "Search the articles", de: "Artikel durchsuchen" })}</span>
          <Search aria-hidden size={20} className="absolute left-4 top-1/2 -translate-y-1/2 opacity-60" />
          <input type="search" value={words} onChange={(event) => setWords(event.target.value)} placeholder={text({ en: "Karaoke, DJ, streaming", de: "Karaoke, DJ, Stream" })} className="field min-h-13 w-full pl-12 pr-4 text-lg" />
        </label>
      )}
      {looked && <p role="status" className={chosen.length ? "sr-only" : "mt-8 text-lg"}>{chosen.length ? text({ en: `${chosen.length} articles`, de: `${chosen.length} Artikel` }) : text({ en: "No record about that yet.", de: "Dazu gibt es noch keine Platte." })}</p>}
      {known.length > 1 && (
        <div role="group" aria-label={text({ en: "What about?", de: "Worum geht es?" })} className="mt-7 flex flex-wrap gap-2.5">
          {[null, ...known].map((id) => (
            <button key={id ?? "all"} type="button" aria-pressed={wanted === id} onClick={() => pick(id)} className="btn btn-line aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-black">{id ? text(CATEGORY_WORDS[id]) : text({ en: "Everything", de: "Alles" })}</button>
          ))}
        </div>
      )}
      <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-14 sm:grid-cols-3 sm:gap-x-8 lg:grid-cols-5">
        {chosen.slice(0, shown).map((article) => <li key={article.slug} className="flex flex-col"><SleeveCard article={article} note={day.format(new Date(article.publishedAt))} /></li>)}
      </ul>
      {chosen.length > shown && <button type="button" onClick={() => setShown(shown + STEP)} className="btn btn-lg btn-line mt-12">{text({ en: "More records", de: "Mehr Platten" })}</button>}
    </>
  )
}
