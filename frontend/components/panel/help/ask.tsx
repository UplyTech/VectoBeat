"use client"

/** Questions and answers. */
import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, ChevronRight } from "lucide-react"
import { findArticle } from "@/lib/guide"
import type { MyTicket } from "@/lib/support/customer"
import { QUESTIONS, type Question } from "@/lib/support/questions"
import { useLocale, useText } from "@/lib/ui-language"
import { ago } from "../when"
import { Write } from "./write"

export function Earlier({ ticket, onOpen }: { ticket: MyTicket; onOpen: () => void }) {
  const text = useText()
  const locale = useLocale()
  return (
    <li className="border-t border-border/70">
      <button type="button" onClick={onOpen} className="group flex min-h-14 w-full items-center justify-between gap-5 py-3 text-left">
        <span className="min-w-0 truncate font-medium group-hover:text-primary">{ticket.subject || text({ en: "Question", de: "Frage" })}</span>
        <span className="shrink-0 text-foreground/60">{ago(ticket.at, locale)}{!ticket.open && text({ en: ", solved", de: ", gelöst" })}</span>
      </button>
    </li>
  )
}

/** Step by step to the article that mostly helps, then the field for everything else. */
export function Ask({ guildId, server, owner, onSent }: { guildId: string; server: string; owner: boolean; onSent: (_id: string) => Promise<void> }) {
  const text = useText()
  const [way, setWay] = useState<Question[]>([])
  const [writing, setWriting] = useState(false)
  const here = way.at(-1)
  const choices = here ? here.next : QUESTIONS
  const back = () => (writing ? setWriting(false) : setWay(way.slice(0, -1)))
  const articles = (here?.articles ?? []).flatMap((slug) => findArticle(slug) ?? [])
  // Nothing to read about this one: straight to the field.
  const nothingToRead = Boolean(here && !here.next && !articles.length && !here.hint)
  return (
    <section>
      {here && (
        <button type="button" onClick={back} className="mb-3 inline-flex min-h-10 items-center gap-2 text-foreground/70 hover:text-primary"><ArrowLeft aria-hidden size={17} /> {text({ en: "Back", de: "Zurück" })}</button>
      )}
      <h2 className="font-sans text-2xl font-semibold tracking-normal">{here ? text(here.ask ?? here.label) : text({ en: "What is it about?", de: "Worum geht es?" })}</h2>
      {choices ? (
        <ul className="mt-4">
          {choices.map((choice) => (
            <li key={choice.label.en} className="border-t border-border/70 last:border-b">
              <button type="button" onClick={() => setWay([...way, choice])} className="group flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left text-lg font-medium hover:text-primary">
                {text(choice.label)} <ChevronRight aria-hidden size={20} className="shrink-0 text-foreground/45 group-hover:text-primary" />
              </button>
            </li>
          ))}
        </ul>
      ) : writing || nothingToRead ? (
        <Write topic={here?.topic ?? "other"} guildId={guildId} server={server} owner={owner} onSent={onSent} />
      ) : (
        <>
          {here?.hint && <p className="mt-3 max-w-[60ch] text-lg text-foreground/80">{text(here.hint)}</p>}
          {here?.command && <p className="mt-4"><code className="rounded-lg bg-foreground/8 px-3.5 py-2 font-mono">{here.command}</code></p>}
          {here?.link && <p className="mt-5"><Link href={here.link.href} target="_blank" className="btn btn-line">{text(here.link.label)}</Link></p>}
          {articles.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-3">
              {articles.map((article) => <li key={article.slug}><Link href={`/guide/${article.slug}`} target="_blank" className="btn btn-line h-auto min-h-11 whitespace-normal py-2 text-left">{text(article.title)}</Link></li>)}
            </ul>
          )}
          <p className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-border/70 pt-6">
            <span>{text({ en: "Did not help?", de: "Hat nicht geholfen?" })}</span>
            <button type="button" onClick={() => setWriting(true)} className="btn btn-flow">{text({ en: "Write to us", de: "Schreib uns" })}</button>
          </p>
        </>
      )}
    </section>
  )
}
