"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Search } from "lucide-react"
import { SolvedThreads, useSolved } from "@/components/community/solved-search"
import { Faq } from "./faq"
import { FAQ_GROUPS } from "@/lib/faq"
import { GUIDE } from "@/lib/guide"
import { useText, useTr } from "@/lib/ui-language"

const QUESTIONS = FAQ_GROUPS.flatMap((group) => group.items)
const plain = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")

/** Type a word, get the answer: searches the frequent questions and the guide in the language of the page, and solved questions of the forum. */
export function AnswerFinder() {
  const text = useText()
  const tr = useTr()
  const [query, setQuery] = useState("")
  const words = plain(query).split(/\s+/).filter((word) => word.length > 1)

  const found = useMemo(() => {
    const score = (...parts: string[]) => {
      const [title, ...rest] = parts.map(plain)
      return words.reduce((sum, word) => sum + (title.includes(word) ? 3 : rest.some((part) => part.includes(word)) ? 1 : -2), 0)
    }
    const rank = <Entry,>(entries: Entry[], of: (entry: Entry) => string[]) =>
      entries.map((entry) => ({ entry, points: score(...of(entry)) })).filter((item) => item.points > 0).sort((a, b) => b.points - a.points).slice(0, 5).map((item) => item.entry)
    return {
      questions: rank(QUESTIONS, (item) => [tr(item.question), tr(item.answer)]),
      articles: rank(GUIDE, (article) => [text(article.title), text(article.intro), ...article.steps.map((step) => `${text(step.title)} ${text(step.body)}`)]),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `words` follows from `query`
  }, [query, text, tr])

  const solved = useSolved(query)
  const searching = words.length > 0
  const questions = searching ? found.questions : QUESTIONS.slice(0, 5)
  const nothing = searching && !found.questions.length && !found.articles.length && solved.ready && !solved.threads.length

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">{text({ en: "Search for an answer", de: "Antwort suchen" })}</span>
        <Search aria-hidden size={24} className="absolute left-5 top-1/2 -translate-y-1/2 text-foreground/50" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={text({ en: "no sound, cancel, DJ role …", de: "kein Ton, kündigen, DJ-Rolle …" })}
          className="field min-h-16 rounded-xl pl-14 text-xl"
        />
      </label>
      <div aria-live="polite" className="mt-8">
        {found.articles.length > 0 && searching && (
          <ul className="mb-6 flex flex-wrap gap-2.5">
            {found.articles.map((article) => (
              <li key={article.slug}>
                <Link href={`/guide/${article.slug}`} className="btn btn-line">
                  {text({ en: "Guide: ", de: "Anleitung: " })}
                  {text(article.title)}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {nothing ? (
          <p className="text-lg text-foreground/75">{text({ en: "Nothing about that yet. Ask us, the ways are right below.", de: "Dazu steht hier noch nichts. Frag uns, die Wege stehen gleich darunter." })}</p>
        ) : (
          questions.length > 0 && <Faq items={questions} />
        )}
        {solved.threads.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-5 text-2xl font-extrabold">{text({ en: "Solved in the forum", de: "Im Forum gelöst" })}</h2>
            <SolvedThreads threads={solved.threads} />
          </section>
        )}
      </div>
    </div>
  )
}
