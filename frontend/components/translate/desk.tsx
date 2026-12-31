"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useCommunity } from "@/components/community/use-community"
import type { Area, TextRow } from "@/lib/translations"
import { REPOSITORY_URL } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { AREA_ORDER, AREA_WORDS } from "./area-words"

export type DeskLanguage = { code: string; name: string; done: number; total: number }
type List = { texts: TextRow[]; total: number; page: number; pages: number }
type State = "open" | "draft" | "all"

const HOLE = /(\{[^{}]*\})/g

/** Where a sentence stands: the page, and what is above and below it there. */
function Surroundings({ row }: { row: TextRow }) {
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
function Original({ row }: { row: TextRow }) {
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

/** One sentence after the other. The next one is there as soon as one is sent or skipped. */
export function Desk({ language, area: fixed, named, onSent }: { language: DeskLanguage; /** Only this part, in the order of the pages. Without it one can choose, and the order is mixed. */ area?: Area; named: boolean; onSent?: () => void }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [chosen, setChosen] = useState<Area | "">("")
  const area = fixed ?? chosen
  const [state, setState] = useState<State>(language.done >= language.total ? "all" : "open")
  const [q, setQ] = useState("")
  const [search, setSearch] = useState("")
  const [list, setList] = useState<List | null>(null)
  const [place, setPlace] = useState(0)
  const [page, setPage] = useState(0)
  const [words, setWords] = useState("")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const latest = useRef(0)

  const load = useCallback(async (wanted: number) => {
    const mine = ++latest.current
    try {
      const answer = await ask<List>("/api/translate", { data: { language: language.code, area, state, q: search, page: wanted, order: fixed ? "place" : "" } })
      if (mine !== latest.current) return
      setList(answer)
      setPage(answer.page)
      setPlace(0)
    } catch (error) {
      if (mine === latest.current) setNote({ good: false, words: problem(error) })
    }
  }, [ask, language.code, area, fixed, state, search, problem])
  useEffect(() => void load(0), [load])

  const sentence = list?.texts[place]
  const own = sentence?.mine?.status === "waiting" ? sentence.mine.words : null
  const declined = sentence?.mine?.status === "declined" ? sentence.mine : null
  useEffect(() => setWords(own ?? declined?.words ?? sentence?.now ?? sentence?.draft ?? ""), [sentence?.hash, own, declined?.words, sentence?.now, sentence?.draft])

  const next = async (sent: boolean) => {
    field.current?.focus()
    if (list && place + 1 < list.texts.length) {
      setPlace(place + 1)
      return
    }
    // A page whose sentences were all sent has moved up; loading it again shows the ones after it.
    await load(sent && state !== "all" ? page : page + 1 < (list?.pages ?? 1) ? page + 1 : 0)
  }
  const send = async () => {
    if (!sentence) return
    setBusy(true)
    try {
      await ask("/api/translate", { method: "POST", data: { language: language.code, hash: sentence.hash, words, named } })
      setNote({ good: true, words: text({ en: "Thank you, that is with us. Here comes the next one.", de: "Danke, das ist bei uns. Hier kommt der nächste." }) })
      onSent?.()
      await next(true)
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }

  const kind = !sentence ? "" : sentence.kind === "name" ? text({ en: "Name of a command or of a field behind it", de: "Name eines Befehls oder eines Felds dahinter" }) : sentence.kind === "text" ? text({ en: "Description of a command in Discord", de: "Beschreibung eines Befehls in Discord" }) : sentence.areas.map((id) => text(AREA_WORDS[id].label)).join(", ")
  const unchanged = words.trim() === (own ?? sentence?.now)
  const left = sentence ? sentence.limit - words.length : 0

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {!fixed && (
          <select aria-label={text({ en: "From where", de: "Woher" })} value={chosen} onChange={(event) => setChosen(event.target.value as Area | "")} className="field w-auto max-sm:w-full">
            <option value="">{text({ en: "Everything", de: "Alles" })}</option>
            {AREA_ORDER.map((id) => <option key={id} value={id}>{text(AREA_WORDS[id].label)}</option>)}
          </select>
        )}
        <select aria-label={text({ en: "Which sentences", de: "Welche Sätze" })} value={state} onChange={(event) => setState(event.target.value as State)} className="field w-auto max-sm:w-full">
          <option value="open">{text({ en: "Not translated yet", de: "Noch nicht übersetzt" })}</option>
          <option value="draft">{text({ en: "Drafts to check", de: "Entwürfe zum Prüfen" })}</option>
          <option value="all">{text({ en: "All, also to improve", de: "Alle, auch zum Verbessern" })}</option>
        </select>
        <form role="search" className="min-w-0 flex-1 basis-56" onSubmit={(event) => { event.preventDefault(); setSearch(q) }}>
          <input type="search" aria-label={text({ en: "Look for a sentence", de: "Einen Satz suchen" })} placeholder={text({ en: "Look for a sentence", de: "Einen Satz suchen" })} value={q} onChange={(event) => { setQ(event.target.value); if (!event.target.value) setSearch("") }} className="field" />
        </form>
      </div>

      {!list && !note && <p role="status" className="mt-8 text-foreground/65">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {list && !sentence && <p className="mt-8 text-xl font-semibold">{search ? text({ en: "No sentence contains that.", de: "Das kommt in keinem Satz vor." }) : state === "draft" ? text({ en: "There are no drafts here.", de: "Hier gibt es keine Entwürfe." }) : text({ en: "Every sentence has a translation. Look under All if you want to improve one.", de: "Jeder Satz ist übersetzt. Unter Alle kannst du einen verbessern." })}</p>}
      {sentence && list && (
        <form
          className="mt-8"
          onSubmit={(event) => {
            event.preventDefault()
            void send()
          }}
        >
          <p className="flex flex-wrap justify-between gap-x-6 text-foreground/65"><span>{kind}</span><span className="tabular-nums">{text({ en: `${page * 20 + place + 1} of ${list.total}`, de: `${page * 20 + place + 1} von ${list.total}` })}</span></p>
          <Original row={sentence} />
          {/\{[^{}]*\}/.test(sentence.text) && <p className="mt-3 max-w-[60ch] text-foreground/70">{text({ en: "VectoBeat fills in what is in curly brackets, a number or a name for example. Leave it as it is and put it where it belongs in your language.", de: "Was in geschweiften Klammern steht, füllt VectoBeat aus, zum Beispiel mit einer Zahl oder einem Namen. Lass es so stehen und setz es dahin, wo es in deiner Sprache hingehört." })}</p>}
          {/`\/[a-z]/.test(sentence.text) && <p className="mt-3 max-w-[60ch] text-foreground/70">{text({ en: "Leave the command in English. The bot puts in the name of your language by itself.", de: "Lass den Befehl auf Englisch stehen. Den Namen in deiner Sprache setzt der Bot selbst ein." })}</p>}
          <Surroundings row={sentence} />
          {declined && <p className="mt-5 max-w-[60ch] border-l-2 border-amber-300 pl-4">{declined.reason ? text({ en: `We did not take your last version: ${declined.reason}`, de: `Deine letzte Fassung haben wir nicht genommen: ${declined.reason}` }) : text({ en: "We did not take your last version. You can try another one.", de: "Deine letzte Fassung haben wir nicht genommen. Du kannst eine andere probieren." })}</p>}
          <label className="mt-6 grid gap-2">
            <span className="font-medium">
              {own ? text({ en: `Your suggestion in ${language.name}, still waiting for us`, de: `Dein Vorschlag auf ${language.name}, wartet noch auf uns` })
                : sentence.draft && !sentence.now ? text({ en: `Draft in ${language.name}, not checked yet`, de: `Entwurf auf ${language.name}, noch nicht geprüft` })
                : text({ en: `In ${language.name}`, de: `Auf ${language.name}` })}
            </span>
            <textarea ref={field} lang={language.code} required rows={sentence.kind === "name" ? 1 : 3} value={words} maxLength={Math.min(5000, sentence.limit)} spellCheck={sentence.kind !== "name"} onChange={(event) => setWords(sentence.kind === "name" ? event.target.value.toLowerCase().replace(/\s/g, "-") : event.target.value)} className={cn("field resize-y text-lg", sentence.kind === "name" && "font-mono")} />
            {(sentence.kind || left < 100) && <span className={cn("tabular-nums text-foreground/60", left < 10 && "text-amber-300")}>{text({ en: `${words.length} of ${sentence.limit} characters`, de: `${words.length} von ${sentence.limit} Zeichen` })}</span>}
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy || !words.trim() || unchanged} className="btn btn-flow disabled:opacity-50">{text({ en: "Send suggestion", de: "Vorschlag absenden" })}</button>
            <button type="button" disabled={busy} onClick={() => { setNote(null); void next(false) }} className="btn btn-line">{text({ en: "Skip", de: "Überspringen" })}</button>
          </div>
        </form>
      )}
      <p role="status" className={cn("mt-4 min-h-6", note?.good === false ? "text-amber-300" : "text-foreground/75")}>{note?.words}</p>
    </div>
  )
}

/** Whether the own name may stand on the list. Counts for everything the person has written. */
export function NameSwitch({ start, onChange }: { start: boolean; onChange?: (_named: boolean) => void }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [named, setNamed] = useState(start)
  const [failed, setFailed] = useState<string | null>(null)
  const change = async (on: boolean) => {
    setNamed(on)
    setFailed(null)
    try {
      await ask("/api/translate", { method: "PATCH", data: { named: on } })
      onChange?.(on)
    } catch (error) {
      setNamed(!on)
      setFailed(problem(error))
    }
  }
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" checked={named} onChange={(event) => void change(event.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
      <span>{text({ en: "Put my name on the list of helpers", de: "Nehmt mich mit Namen in die Mitmachliste auf" })}<span className="mt-0.5 block text-foreground/65">{text({ en: "Your Discord name, visible to everybody on the page Translate. You can take it off again at any time.", de: "Dein Discord-Name, für alle sichtbar auf der Seite Übersetzen. Du kannst ihn jederzeit wieder herausnehmen." })}</span>{failed && <span role="alert" className="mt-1 block text-amber-300">{failed}</span>}</span>
    </label>
  )
}
