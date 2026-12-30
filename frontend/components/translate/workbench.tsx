"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { useCommunity } from "@/components/community/use-community"
import type { Progress, TextRow } from "@/lib/translations"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Code = Progress["code"]
type List = { texts: TextRow[]; total: number; page: number; pages: number }

/** Round down: 100 % must not stand there while a sentence is missing. */
const percent = (entry: Progress) => (entry.total ? Math.floor((entry.done / entry.total) * 100) : 0)

export function Workbench({ languages, start, signedIn, named }: { languages: Progress[]; start: Code | null; signedIn: boolean; named: boolean }) {
  const text = useText()
  const locale = useLocale()
  const [chosen, setChosen] = useState<Code | null>(start)
  const bench = useRef<HTMLElement>(null)
  const choose = (code: Code) => {
    setChosen(code)
    window.history.replaceState(null, "", `?language=${code}`)
    requestAnimationFrame(() => bench.current?.scrollIntoView({ block: "start", behavior: "smooth" }))
  }
  const language = languages.find((entry) => entry.code === chosen)
  return (
    <>
      <section className="wrap pb-16">
        <h2 className="text-3xl font-extrabold">{text({ en: "Which language do you speak?", de: "Welche Sprache sprichst du?" })}</h2>
        <ul className="mt-5">
          {languages.map((entry) => (
            <li key={entry.code} className="border-t border-border last:border-b">
              <button type="button" lang={entry.code} aria-pressed={entry.code === chosen} onClick={() => choose(entry.code)} className="group grid min-h-16 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 py-3 text-left sm:grid-cols-[11rem_minmax(0,1fr)_9rem]">
                <span className={cn("text-xl font-semibold group-hover:text-primary", entry.code === chosen && "text-primary")}>{entry.name}</span>
                <span aria-hidden className="col-span-2 row-start-2 mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/12 sm:col-span-1 sm:row-start-auto sm:mt-0"><span className="block h-full rounded-full bg-primary" style={{ width: `${percent(entry)}%` }} /></span>
                <span lang={locale} className="text-right tabular-nums text-foreground/70">{entry.done >= entry.total ? text({ en: "complete", de: "vollständig" }) : text({ en: `${percent(entry)}% done`, de: `${percent(entry)} % fertig` })}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section ref={bench} className="wrap scroll-mt-24 pb-20" aria-live="polite">
        {language && (signedIn ? <Desk key={language.code} language={language} named={named} /> : <SignIn language={language} />)}
      </section>
    </>
  )
}

function SignIn({ language }: { language: Progress }) {
  const text = useText()
  return (
    <div className="panel p-6 sm:p-10">
      <h2 className="text-3xl font-extrabold">{text({ en: "One step before the first sentence", de: "Ein Schritt vor dem ersten Satz" })}</h2>
      <p className="mt-3 max-w-[54ch] text-lg text-foreground/75">{text({ en: "Sign in with Discord, so that we know which suggestions belong together. Your name appears nowhere unless you want it to.", de: "Melde dich mit Discord an, damit wir wissen, welche Vorschläge zusammengehören. Dein Name steht nirgends, außer du willst es." })}</p>
      <Link href={`/login?next=${encodeURIComponent(`/translate?language=${language.code}`)}`} className="btn btn-flow mt-6">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>
    </div>
  )
}

const HOLE = /(\{[^{}]*\})/g

/** One sentence after the other. The next one is there as soon as one is sent or skipped. */
function Desk({ language, named: startNamed }: { language: Progress; named: boolean }) {
  const text = useText()
  const ask = usePanelRequest()
  const { problem } = useCommunity()
  const [part, setPart] = useState<"" | "website" | "bot">("")
  const [state, setState] = useState<"open" | "all">(language.done >= language.total ? "all" : "open")
  const [q, setQ] = useState("")
  const [search, setSearch] = useState("")
  const [list, setList] = useState<List | null>(null)
  const [place, setPlace] = useState(0)
  const [page, setPage] = useState(0)
  const [words, setWords] = useState("")
  const [named, setNamed] = useState(startNamed)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const latest = useRef(0)

  const load = useCallback(async (wanted: number) => {
    const mine = ++latest.current
    try {
      const answer = await ask<List>("/api/translate", { data: { language: language.code, part, state, q: search, page: wanted } })
      if (mine !== latest.current) return
      setList(answer)
      setPage(answer.page)
      setPlace(0)
    } catch (error) {
      if (mine === latest.current) setNote({ good: false, words: problem(error) })
    }
  }, [ask, language.code, part, state, search, problem])
  useEffect(() => void load(0), [load])

  const sentence = list?.texts[place]
  const own = sentence?.mine?.status === "waiting" ? sentence.mine.words : null
  useEffect(() => setWords(own ?? sentence?.now ?? ""), [sentence?.hash, own, sentence?.now])

  const next = async (sent: boolean) => {
    field.current?.focus()
    if (list && place + 1 < list.texts.length) {
      setPlace(place + 1)
      return
    }
    // A page whose sentences were all sent has moved up; loading it again shows the ones after it.
    await load(sent && state === "open" ? page : page + 1 < (list?.pages ?? 1) ? page + 1 : 0)
  }
  const send = async () => {
    if (!sentence) return
    setBusy(true)
    try {
      await ask("/api/translate", { method: "POST", data: { language: language.code, hash: sentence.hash, words, named } })
      setNote({ good: true, words: text({ en: "Thank you, that is with us. Here comes the next one.", de: "Danke, das ist bei uns. Hier kommt der nächste." }) })
      await next(true)
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }
  const change = async (on: boolean) => {
    setNamed(on)
    try {
      await ask("/api/translate", { method: "PATCH", data: { named: on } })
    } catch (error) {
      setNamed(!on)
      setNote({ good: false, words: problem(error) })
    }
  }

  return (
    <div className="panel p-5 sm:p-10">
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label={text({ en: "From where", de: "Woher" })} value={part} onChange={(event) => setPart(event.target.value as typeof part)} className="field w-auto">
          <option value="">{text({ en: "Website and bot", de: "Website und Bot" })}</option>
          <option value="website">{text({ en: "Website only", de: "Nur Website" })}</option>
          <option value="bot">{text({ en: "Bot only", de: "Nur Bot" })}</option>
        </select>
        <select aria-label={text({ en: "Which sentences", de: "Welche Sätze" })} value={state} onChange={(event) => setState(event.target.value as typeof state)} className="field w-auto">
          <option value="open">{text({ en: "Not translated yet", de: "Noch nicht übersetzt" })}</option>
          <option value="all">{text({ en: "All, also to improve", de: "Alle, auch zum Verbessern" })}</option>
        </select>
        <form role="search" className="min-w-0 flex-1 basis-56" onSubmit={(event) => { event.preventDefault(); setSearch(q) }}>
          <input type="search" aria-label={text({ en: "Look for a sentence", de: "Einen Satz suchen" })} placeholder={text({ en: "Look for a sentence", de: "Einen Satz suchen" })} value={q} onChange={(event) => { setQ(event.target.value); if (!event.target.value) setSearch("") }} className="field" />
        </form>
      </div>

      {!list && !note && <p role="status" className="mt-8 text-foreground/65">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {list && !sentence && <p className="mt-8 text-xl font-semibold">{search ? text({ en: "No sentence contains that.", de: "Das kommt in keinem Satz vor." }) : text({ en: "Every sentence has a translation. Look under All if you want to improve one.", de: "Jeder Satz ist übersetzt. Unter Alle kannst du einen verbessern." })}</p>}
      {sentence && (
        <form
          className="mt-8"
          onSubmit={(event) => {
            event.preventDefault()
            void send()
          }}
        >
          <p className="text-foreground/65">{sentence.parts.includes("bot") ? (sentence.short ? text({ en: "Description of a command in Discord, at most 100 characters", de: "Beschreibung eines Befehls in Discord, höchstens 100 Zeichen" }) : text({ en: "The bot says this in Discord", de: "Das sagt der Bot in Discord" })) : text({ en: "This stands on the website or in a mail", de: "Das steht auf der Website oder in einer Mail" })}</p>
          <p lang="en" className="mt-2 max-w-[60ch] whitespace-pre-wrap break-words text-2xl font-semibold leading-snug">
            {sentence.text.split(HOLE).map((piece, index) => (index % 2 ? <code key={index} className="rounded bg-secondary/35 px-1.5 font-mono text-[0.85em]">{piece}</code> : piece))}
          </p>
          {/\{[^{}]*\}/.test(sentence.text) && <p className="mt-3 max-w-[60ch] text-foreground/70">{text({ en: "VectoBeat fills in what is in curly brackets, a number or a name for example. Leave it as it is and put it where it belongs in your language.", de: "Was in geschweiften Klammern steht, füllt VectoBeat aus, zum Beispiel mit einer Zahl oder einem Namen. Lass es so stehen und setz es dahin, wo es in deiner Sprache hingehört." })}</p>}
          <label className="mt-6 grid gap-2">
            <span className="font-medium">{own ? text({ en: `Your suggestion in ${language.name}, still waiting for us`, de: `Dein Vorschlag auf ${language.name}, wartet noch auf uns` }) : text({ en: `In ${language.name}`, de: `Auf ${language.name}` })}</span>
            <textarea ref={field} lang={language.code} required rows={3} value={words} maxLength={sentence.short ? 100 : 5000} onChange={(event) => setWords(event.target.value)} className="field resize-y text-lg" />
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy || !words.trim() || words.trim() === (own ?? sentence.now)} className="btn btn-flow disabled:opacity-50">{text({ en: "Send suggestion", de: "Vorschlag absenden" })}</button>
            <button type="button" disabled={busy} onClick={() => { setNote(null); void next(false) }} className="btn btn-line">{text({ en: "Skip", de: "Überspringen" })}</button>
          </div>
        </form>
      )}
      <p role="status" className={cn("mt-4 min-h-6", note?.good === false ? "text-amber-300" : "text-foreground/75")}>{note?.words}</p>
      <label className="mt-6 flex items-start gap-3 border-t border-border pt-6">
        <input type="checkbox" checked={named} onChange={(event) => void change(event.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
        <span>{text({ en: "Put my name on the list of helpers", de: "Nehmt mich mit Namen in die Mitmachliste auf" })}<span className="mt-0.5 block text-foreground/65">{text({ en: "Your Discord name, visible to everybody at the bottom of this page. You can take it off again at any time.", de: "Dein Discord-Name, für alle sichtbar unten auf dieser Seite. Du kannst ihn jederzeit wieder herausnehmen." })}</span></span>
      </label>
    </div>
  )
}
