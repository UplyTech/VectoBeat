"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { findArticle } from "@/lib/guide"
import { QUESTIONS, type Question } from "@/lib/support/questions"
import { useText } from "@/lib/ui-language"

/** Two taps to the solution, for everybody who does not know what to search for. The same questions as in the Control Panel. */
export function HelpTree() {
  const text = useText()
  const [way, setWay] = useState<Question[]>([])
  const head = useRef<HTMLHeadingElement>(null)
  const here = way.at(-1)
  const choices = here ? here.next : QUESTIONS
  const articles = (here?.articles ?? []).flatMap((slug) => findArticle(slug) ?? [])
  useEffect(() => {
    if (way.length) head.current?.focus()
  }, [way])

  return (
    <section aria-label={text({ en: "Find the solution step by step", de: "Schritt für Schritt zur Lösung" })} className="rounded-2xl bg-[#2a1156] p-6 text-white sm:p-10">
      {here && (
        <button type="button" onClick={() => setWay(way.slice(0, -1))} className="mb-4 inline-flex min-h-10 items-center gap-2 text-[#e4d8ff] hover:text-white">
          <ArrowLeft aria-hidden size={18} /> {text({ en: "Back", de: "Zurück" })}
        </button>
      )}
      <h2 ref={head} tabIndex={-1} className="text-2xl font-extrabold outline-none sm:text-3xl">{here ? text(here.ask ?? here.label) : text({ en: "What is it about?", de: "Worum geht es?" })}</h2>
      {choices ? (
        <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {choices.map((choice) => (
            <li key={choice.label.en}>
              <button type="button" onClick={() => setWay([...way, choice])} className="min-h-14 w-full rounded-xl bg-white/10 px-5 py-3 text-left text-lg font-medium hover:bg-white/20">{text(choice.label)}</button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-4 max-w-[60ch] text-lg text-[#e4d8ff]">{here?.hint ? text(here.hint) : articles.length ? text({ en: "There is a guide for that.", de: "Dafür gibt es eine Anleitung." }) : text({ en: "Write to us, a person reads it.", de: "Schreib uns, ein Mensch liest es." })}</p>
          {here?.command && <p className="mt-5"><code className="rounded-lg bg-black/35 px-4 py-2.5 font-mono text-lg">{here.command}</code></p>}
          <p className="mt-7 flex flex-wrap items-center gap-3">
            {here?.link && <Link href={here.link.href} className="btn btn-line">{text(here.link.label)}</Link>}
            {articles.map((article) => <Link key={article.slug} href={`/guide/${article.slug}`} className="btn btn-line h-auto min-h-11 whitespace-normal py-2 text-left">{text(article.title)}</Link>)}
            <a href="#write" className="btn btn-flow">{text({ en: "Write to us", de: "Schreib uns" })}</a>
          </p>
        </>
      )}
    </section>
  )
}
