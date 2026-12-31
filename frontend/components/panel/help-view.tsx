"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ChevronRight } from "lucide-react"
import { useCommunity } from "@/components/community/use-community"
import { findArticle } from "@/lib/guide"
import type { MyTicket } from "@/lib/support/customer"
import { QUESTIONS, type Question } from "@/lib/support/questions"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { AccessBlock } from "./support-access"
import { ViewHeader } from "./ui"
import { ago } from "./when"

const LOOK_EVERY = 12_000

/** Help inside the panel: a few questions first, then a person. What is written here is the same ticket as anywhere else. */
export function HelpView({ guildId, server, owner }: { guildId: string; server: string; owner: boolean }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [tickets, setTickets] = useState<MyTicket[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { tickets: list } = await ask<{ tickets: MyTicket[] }>("/api/support/mine")
      setTickets(list)
      setFailed(null)
      return list
    } catch (error) {
      setFailed(problem(error))
      return null
    }
  }, [ask, problem])
  // A conversation that is still open is what people came back for.
  useEffect(() => void load().then((list) => setOpen(list?.find((ticket) => ticket.open)?.id ?? null)), [load])
  useEffect(() => {
    const timer = window.setInterval(() => document.visibilityState === "visible" && open && void load(), LOOK_EVERY)
    return () => window.clearInterval(timer)
  }, [load, open])

  const shown = tickets?.find((ticket) => ticket.id === open)
  const others = tickets?.filter((ticket) => ticket.id !== open) ?? []
  return (
    <>
      <ViewHeader title={text({ en: "Help", de: "Hilfe" })} intro={text({ en: "Mostly there is an answer already. If not, you write to us, and a person reads it.", de: "Meistens gibt es schon eine Antwort. Wenn nicht, schreibst du uns, und ein Mensch liest es." })} />
      {owner && <AccessBlock guildId={guildId} />}
      {failed && <p role="alert" className="mb-5 text-amber-300">{failed}</p>}
      <div className="max-w-3xl">
        {shown ? (
          <Conversation key={shown.id} ticket={shown} onSent={load} onNew={() => setOpen(null)} />
        ) : (
          <Ask guildId={guildId} server={server} owner={owner} onSent={async (id) => { await load(); setOpen(id) }} />
        )}
        {others.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-3 font-sans text-xl font-semibold tracking-normal">{text({ en: "Earlier questions", de: "Frühere Fragen" })}</h2>
            <ul>{others.map((ticket) => <Earlier key={ticket.id} ticket={ticket} onOpen={() => setOpen(ticket.id)} />)}</ul>
          </section>
        )}
      </div>
    </>
  )
}

function Earlier({ ticket, onOpen }: { ticket: MyTicket; onOpen: () => void }) {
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
function Ask({ guildId, server, owner, onSent }: { guildId: string; server: string; owner: boolean; onSent: (_id: string) => Promise<void> }) {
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

function Write({ topic, guildId, server, owner, onSent }: { topic: string; guildId: string; server: string; owner: boolean; onSent: (_id: string) => Promise<void> }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const id = useId()
  const [message, setMessage] = useState("")
  const [withState, setWithState] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const send = async () => {
    setBusy(true)
    setFailed(null)
    try {
      const { id: ticket } = await ask<{ id: string }>("/api/support/chat", { method: "POST", data: { step: "open", topic, message, withState, guildId: owner ? guildId : undefined } })
      await onSent(ticket)
    } catch (error) {
      setFailed(problem(error))
      setBusy(false)
    }
  }
  return (
    <form className="mt-5" onSubmit={(event) => { event.preventDefault(); void send() }}>
      <label htmlFor={id} className="font-medium">{text({ en: "What happens, and what did you expect?", de: "Was passiert, und was hast du erwartet?" })}</label>
      <textarea id={id} required autoFocus rows={6} maxLength={4000} value={message} onChange={(event) => setMessage(event.target.value)} className="field mt-2 resize-y" />
      {owner && (
        <label className="mt-4 flex items-start gap-3">
          <input type="checkbox" checked={withState} onChange={(event) => setWithState(event.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
          <span>
            {text({ en: `Send along how the bot is doing on ${server}`, de: `Mitschicken, wie es dem Bot auf ${server} geht` })}
            <span className="mt-0.5 block text-foreground/65">{text({ en: "Whether it is connected and playing, the volume, and how many people and songs there are. No titles and no names.", de: "Ob er verbunden ist und spielt, die Lautstärke und wie viele Leute und Lieder da sind. Keine Titel und keine Namen." })}</span>
          </span>
        </label>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy || !message.trim()} className="btn btn-flow disabled:opacity-50">{text({ en: "Send", de: "Abschicken" })}</button>
        <Link href="/privacy#kontakt" className="text-foreground/65 underline underline-offset-4 hover:text-primary">{text({ en: "What happens with it", de: "Was damit passiert" })}</Link>
      </div>
      {failed && <p role="alert" className="mt-4 text-amber-300">{failed}</p>}
    </form>
  )
}

function Conversation({ ticket, onSent, onNew }: { ticket: MyTicket; onSent: () => Promise<unknown>; onNew: () => void }) {
  const text = useText()
  const locale = useLocale()
  const { ask, problem } = useCommunity()
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const end = useRef<HTMLLIElement>(null)
  const count = ticket.messages.length
  const before = useRef(count)
  useEffect(() => {
    // Only new words move the page, not the first look at an old conversation.
    if (count > before.current) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    before.current = count
  }, [count])
  const answered = ticket.messages.some((message) => message.team)
  const send = async () => {
    setBusy(true)
    setFailed(null)
    try {
      await ask("/api/support/chat", { method: "POST", data: { step: "reply", id: ticket.id, message: draft } })
      setDraft("")
      await onSent()
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }
  return (
    <section>
      <button type="button" onClick={onNew} className="mb-5 inline-flex min-h-10 items-center gap-2 text-foreground/70 hover:text-primary"><ArrowLeft aria-hidden size={17} /> {text({ en: "Ask something else", de: "Etwas anderes fragen" })}</button>
      <ol aria-live="polite" className="space-y-5">
        {ticket.messages.map((message, index) => (
          <li key={message.id} ref={index === count - 1 ? end : undefined} className={cn("max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[75%]", message.team ? "rounded-bl-sm bg-[#2a1156]" : "ml-auto rounded-br-sm bg-foreground/10")}>
            <p className="whitespace-pre-wrap break-words">{message.body}</p>
            <p className="mt-1 text-sm text-foreground/60">{message.team ? message.name || "VectoBeat" : text({ en: "You", de: "Du" })}, {ago(message.at, locale)}</p>
          </li>
        ))}
      </ol>
      {!answered && ticket.open && <p className="mt-6 text-foreground/70">{text({ en: "We have it. The answer appears here, you can close the page in the meantime.", de: "Ist angekommen. Die Antwort erscheint hier, du kannst die Seite solange zumachen." })}</p>}
      {!ticket.open && <p className="mt-6 text-foreground/70">{text({ en: "This question is solved. Write again and it is open once more.", de: "Diese Frage ist gelöst. Schreib noch einmal, dann ist sie wieder offen." })}</p>}
      <form className="mt-5 flex items-end gap-3" onSubmit={(event) => { event.preventDefault(); void send() }}>
        <textarea aria-label={text({ en: "Your message", de: "Deine Nachricht" })} rows={2} maxLength={4000} value={draft} onChange={(event) => setDraft(event.target.value)} className="field min-w-0 flex-1 resize-y" />
        <button type="submit" disabled={busy || !draft.trim()} className="btn btn-flow shrink-0 disabled:opacity-50">{text({ en: "Send", de: "Senden" })}</button>
      </form>
      {failed && <p role="alert" className="mt-3 text-amber-300">{failed}</p>}
    </section>
  )
}
