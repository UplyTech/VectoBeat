"use client"

import { useState } from "react"
import { useLocale, useText } from "@/lib/ui-language"
import { SleeveCard } from "./sleeve"
import type { ArticleCard } from "./types"
import { CATEGORY_WORDS } from "./words"

const STEP = 15

/** All articles as records on wooden boards, sorted by what they are about. */
export function Shelf({ articles }: { articles: ArticleCard[] }) {
  const text = useText()
  const locale = useLocale()
  const [wanted, setWanted] = useState<string | null>(null)
  const [shown, setShown] = useState(STEP)
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" })
  const known = [...new Set(articles.map((article) => article.category))].filter((id) => CATEGORY_WORDS[id])
  const chosen = articles.filter((article) => !wanted || article.category === wanted)
  const pick = (id: string | null) => {
    setWanted(id)
    setShown(STEP)
  }
  return (
    <>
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
