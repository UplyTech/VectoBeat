"use client"

import { useEffect, useRef, useState } from "react"
import { Empty } from "@/components/panel/ui"
import { AREA_ORDER, AREA_WORDS } from "@/components/translate/area-words"
import type { Translator } from "@/lib/community/translators"
import { ONLINE_FROM } from "@/lib/i18n/share"
import type { Progress, WaitingSuggestion } from "@/lib/translations"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { Ago, AreaHeader, Choices, Heading, Pages, SearchField, State, SureButton, useTeamAction, useTeamData } from "../parts"

type List = { suggestions: WaitingSuggestion[]; languages: Progress[]; page: number; pages: number }
type Tab = "waiting" | "draft" | "accepted" | "people" | "languages"
type Step = "accept" | "decline"

export function TranslationsTool({ mayChange }: { mayChange: boolean }) {
  const text = useText()
  const [tab, setTab] = useState<Tab>("waiting")
  return (
    <>
      <AreaHeader area="translations" actions={<a href="/translate" className="btn btn-line">{text({ en: "Page for volunteers", de: "Seite für Freiwillige" })}</a>} />
      <div className="mb-5">
        <Choices label={text({ en: "What to show", de: "Was zu sehen ist" })} value={tab} onChange={setTab} options={[
          { value: "waiting", label: text({ en: "To check", de: "Zu prüfen" }) },
          { value: "draft", label: text({ en: "Drafts", de: "Entwürfe" }) },
          { value: "accepted", label: text({ en: "Accepted", de: "Angenommen" }) },
          { value: "people", label: text({ en: "Translators", de: "Übersetzer" }) },
          { value: "languages", label: text({ en: "Languages", de: "Sprachen" }) },
        ]} />
      </div>
      {tab === "people" ? <People mayChange={mayChange} /> : tab === "languages" ? <Languages mayChange={mayChange} /> : <Suggestions key={tab} state={tab} mayChange={mayChange} />}
    </>
  )
}

function Suggestions({ state, mayChange }: { state: "waiting" | "draft" | "accepted"; mayChange: boolean }) {
  const text = useText()
  const [language, setLanguage] = useState("")
  const [area, setArea] = useState("")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [reason, setReason] = useState("")
  const { data, failed, busy, reload } = useTeamData<List>("/api/team/translations", { state, language, area, q, page })
  const { run, busy: sending } = useTeamAction()
  useEffect(() => setPicked([]), [data])
  const ids = data?.suggestions.map((entry) => entry.id) ?? []
  const decide = async (id: string, step: Step, more: { words?: string; reason?: string }) => {
    const done = step === "accept" ? text({ en: "Accepted, visible within a minute", de: "Angenommen, in einer Minute zu sehen" }) : state === "accepted" ? text({ en: "Taken back", de: "Zurückgenommen" }) : text({ en: "Declined", de: "Abgelehnt" })
    if (await run(`/api/team/translations/${id}`, "PATCH", { step, ...more }, done)) await reload()
  }
  const [result, setResult] = useState("")
  const decideAll = async (step: Step) => {
    const answer = await run<{ done: number; left: number }>("/api/team/translations", "POST", { ids: picked, step, reason: step === "decline" ? reason : undefined })
    if (!answer) return
    setReason("")
    setResult(answer.left ? text({ en: `${answer.done} done, ${answer.left} do not fit yet and are still here.`, de: `${answer.done} erledigt, ${answer.left} passen so noch nicht und stehen weiter hier.` }) : text({ en: `${answer.done} done.`, de: `${answer.done} erledigt.` }))
    await reload()
  }
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <select aria-label={text({ en: "Language", de: "Sprache" })} value={language} onChange={(event) => { setLanguage(event.target.value); setPage(0) }} className="field w-auto max-sm:w-full">
          <option value="">{text({ en: "Every language", de: "Jede Sprache" })}</option>
          {data?.languages.map((entry) => {
            const count = state === "waiting" ? entry.waiting : state === "draft" ? entry.drafts : 0
            return <option key={entry.code} value={entry.code}>{count ? `${entry.name} (${count})` : entry.name}</option>
          })}
        </select>
        <select aria-label={text({ en: "Part", de: "Bereich" })} value={area} onChange={(event) => { setArea(event.target.value); setPage(0) }} className="field w-auto max-sm:w-full">
          <option value="">{text({ en: "Every part", de: "Jeder Bereich" })}</option>
          {AREA_ORDER.map((id) => <option key={id} value={id}>{text(AREA_WORDS[id].label)}</option>)}
        </select>
        <SearchField label={text({ en: "Search original or translation", de: "Original oder Übersetzung suchen" })} value={q} onChange={(value) => { setQ(value); setPage(0) }} />
      </div>
      <p role="status" className="min-h-6 text-foreground/75">{result}</p>
      <State data={data} failed={failed} onRetry={reload}>
        {mayChange && state !== "accepted" && ids.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 py-3">
            <label className="flex min-h-10 items-center gap-3 font-medium">
              <input type="checkbox" checked={picked.length === ids.length} onChange={(event) => setPicked(event.target.checked ? ids : [])} className="size-5 accent-primary" />
              {picked.length ? text({ en: `${picked.length} chosen`, de: `${picked.length} ausgewählt` }) : text({ en: "Choose all on this page", de: "Alle auf dieser Seite auswählen" })}
            </label>
            {picked.length > 0 && (
              <>
                <button type="button" disabled={sending} onClick={() => void decideAll("accept")} className="btn btn-sm btn-flow disabled:opacity-50">{text({ en: "Accept them", de: "Annehmen" })}</button>
                {state === "waiting" && <input value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} aria-label={text({ en: "Reason for declining", de: "Grund fürs Ablehnen" })} placeholder={text({ en: "Reason for declining", de: "Grund fürs Ablehnen" })} className="field min-w-0 flex-1 basis-52" />}
                <button type="button" disabled={sending || (state === "waiting" && !reason.trim())} onClick={() => void decideAll("decline")} className="btn btn-sm btn-line disabled:opacity-50">{state === "draft" ? text({ en: "Delete them", de: "Löschen" }) : text({ en: "Decline them", de: "Ablehnen" })}</button>
              </>
            )}
          </div>
        )}
        {data?.suggestions.length === 0 && (
          <Empty title={state === "waiting" ? text({ en: "Nothing to check", de: "Nichts zu prüfen" }) : state === "draft" ? text({ en: "No drafts", de: "Keine Entwürfe" }) : text({ en: "Nothing accepted yet", de: "Noch nichts angenommen" })}>
            {state === "waiting" ? text({ en: "New suggestions come from translators and from the page for volunteers.", de: "Neue Vorschläge kommen von den Übersetzern und über die Seite für Freiwillige." }) : state === "draft" ? text({ en: "Under Languages you can read them in from a file.", de: "Unter Sprachen kannst du sie aus einer Datei einlesen." }) : undefined}
          </Empty>
        )}
        <ul aria-busy={busy} className={busy ? "opacity-60" : undefined}>
          {data?.suggestions.map((entry) => (
            <Suggestion key={entry.id} entry={entry} state={state} mayChange={mayChange} busy={sending} picked={picked.includes(entry.id)} onPick={(on) => setPicked((now) => (on ? [...now, entry.id] : now.filter((id) => id !== entry.id)))} onDecide={decide} />
          ))}
        </ul>
        {data && <Pages page={data.page} pages={data.pages} onChange={setPage} />}
      </State>
    </>
  )
}

function Suggestion({ entry, state, mayChange, busy, picked, onPick, onDecide }: { entry: WaitingSuggestion; state: "waiting" | "draft" | "accepted"; mayChange: boolean; busy: boolean; picked: boolean; onPick: (_on: boolean) => void; onDecide: (_id: string, _step: Step, _more: { words?: string; reason?: string }) => Promise<void> }) {
  const text = useText()
  const [words, setWords] = useState(entry.words)
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState("")
  const accepted = state === "accepted"
  const from = state === "draft" ? text({ en: "draft, not checked yet", de: "Entwurf, noch nicht geprüft" }) : entry.translator ? `${entry.name ?? text({ en: "without a name", de: "ohne Namen" })} (${text({ en: "translator", de: "Übersetzer" })})` : (entry.name ?? text({ en: "without a name", de: "ohne Namen" }))
  return (
    <li className="border-t border-border/70 py-5">
      <div className="flex items-start gap-3 text-foreground/65">
        {mayChange && !accepted && <input type="checkbox" checked={picked} aria-label={text({ en: "Choose", de: "Auswählen" })} onChange={(event) => onPick(event.target.checked)} className="mt-0.5 size-5 shrink-0 accent-primary" />}
        <p>{[entry.languageName, entry.areas.map((id) => text(AREA_WORDS[id].label)).join(" / "), from].filter(Boolean).join(", ")}, <Ago at={entry.at} /></p>
      </div>
      <p lang="en" className="mt-1.5 max-w-[76ch] whitespace-pre-wrap break-words text-lg font-semibold">{entry.source}</p>
      {(entry.about || entry.near.length > 0 || entry.places.length > 0) && (
        <details className="mt-1 text-foreground/65">
          <summary className="min-h-8 cursor-pointer">{text({ en: "Where it stands", de: "Wo es steht" })}</summary>
          {entry.about && <p lang="en">{entry.about}</p>}
          {entry.places.map((place) => <p key={place.file} className="break-all font-mono text-[0.92em]">{place.page ?? place.file}</p>)}
          {entry.near.map((other) => <p key={other} lang="en" className="max-w-[76ch] break-words border-l-2 border-border pl-3">{other}</p>)}
        </details>
      )}
      {!accepted && entry.now && entry.now !== entry.words && <p className="mt-1 max-w-[76ch] break-words text-foreground/70">{text({ en: "Today: ", de: "Heute: " })}<span lang={entry.language}>{entry.now}</span></p>}
      {accepted || !mayChange ? (
        <p lang={entry.language} className="mt-2 max-w-[76ch] whitespace-pre-wrap break-words text-lg">{entry.words}</p>
      ) : (
        <textarea aria-label={text({ en: "Suggestion, can be corrected", de: "Vorschlag, lässt sich verbessern" })} lang={entry.language} rows={Math.min(6, 1 + Math.ceil(entry.words.length / 90))} maxLength={entry.limit} value={words} onChange={(event) => setWords(event.target.value)} className="field mt-3 max-w-3xl resize-y text-lg" />
      )}
      {mayChange && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {!accepted && !declining && <button type="button" disabled={busy || !words.trim()} onClick={() => void onDecide(entry.id, "accept", { words })} className="btn btn-sm btn-flow disabled:opacity-50">{words === entry.words ? text({ en: "Accept", de: "Annehmen" }) : text({ en: "Accept corrected", de: "Verbessert annehmen" })}</button>}
          {state !== "waiting" ? (
            <button type="button" disabled={busy} onClick={() => void onDecide(entry.id, "decline", {})} className="btn btn-sm btn-line disabled:opacity-50">{accepted ? text({ en: "Take back", de: "Zurücknehmen" }) : text({ en: "Delete", de: "Löschen" })}</button>
          ) : declining ? (
            <form className="flex min-w-0 flex-1 flex-wrap items-center gap-3" onSubmit={(event) => { event.preventDefault(); void onDecide(entry.id, "decline", { reason }) }}>
              <input autoFocus required value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} aria-label={text({ en: "Reason, the person reads it", de: "Grund, die Person liest ihn" })} placeholder={text({ en: "Reason, the person reads it", de: "Grund, die Person liest ihn" })} className="field min-w-0 max-w-xl flex-1 basis-56" />
              <button type="submit" disabled={busy || !reason.trim()} className="btn btn-sm btn-flow disabled:opacity-50">{text({ en: "Decline", de: "Ablehnen" })}</button>
              <button type="button" onClick={() => setDeclining(false)} className="btn btn-sm btn-line">{text({ en: "Cancel", de: "Abbrechen" })}</button>
            </form>
          ) : (
            <button type="button" disabled={busy} onClick={() => setDeclining(true)} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Decline", de: "Ablehnen" })}</button>
          )}
        </div>
      )}
    </li>
  )
}

type Person = Translator & { accepted: number }
const GROUPS = [
  { state: "waiting", title: { en: "Want to join", de: "Möchten mitmachen" } },
  { state: "in", title: { en: "Translate with us", de: "Übersetzen mit" } },
  { state: "out", title: { en: "Declined or finished", de: "Abgelehnt oder fertig" } },
] as const

function People({ mayChange }: { mayChange: boolean }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<{ translators: Person[] }>("/api/team/translations/translators")
  return (
    <State data={data} failed={failed} onRetry={reload}>
      {data?.translators.length === 0 && <Empty title={text({ en: "Nobody has signed up yet", de: "Noch hat sich niemand angemeldet" })} />}
      {GROUPS.map(({ state, title }) => {
        const people = data?.translators.filter((person) => person.state === state) ?? []
        if (!people.length) return null
        return (
          <section key={state}>
            <Heading>{text(title)}</Heading>
            <ul>{people.map((person) => <PersonLine key={`${person.discordId} ${person.language}`} person={person} mayChange={mayChange} onDone={reload} />)}</ul>
          </section>
        )
      })}
    </State>
  )
}

function PersonLine({ person, mayChange, onDone }: { person: Person; mayChange: boolean; onDone: () => Promise<void> }) {
  const text = useText()
  const { run, busy } = useTeamAction()
  const [message, setMessage] = useState("")
  const decide = async (state: "in" | "out") => {
    const done = state === "in" ? text({ en: `${person.name} translates with us now`, de: `${person.name} übersetzt jetzt mit uns` }) : text({ en: "Done, the person hears from us", de: "Erledigt, die Person hört von uns" })
    if (await run("/api/team/translations/translators", "POST", { id: person.discordId, language: person.language, state, message }, done)) await onDone()
  }
  return (
    <li className="border-t border-border/70 py-5">
      <p className="break-words text-lg font-semibold">{text({ en: `${person.name}, ${person.languageName}`, de: `${person.name}, ${person.languageName}` })}</p>
      <p className="text-foreground/65"><Ago at={person.createdAt} />{person.accepted > 0 && `, ${person.accepted === 1 ? text({ en: "1 text accepted", de: "1 Text angenommen" }) : text({ en: `${person.accepted} texts accepted`, de: `${person.accepted} Texte angenommen` })}`}</p>
      {person.wish && <p className="mt-2 max-w-[76ch] whitespace-pre-wrap break-words">{person.wish}</p>}
      {person.message && <p className="mt-2 max-w-[76ch] whitespace-pre-wrap break-words border-l-2 border-border pl-4 text-foreground/70">{person.message}</p>}
      {mayChange && (
        <div className="mt-3 grid max-w-3xl gap-3">
          <textarea rows={2} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} aria-label={text({ en: "Message to the person", de: "Nachricht an die Person" })} placeholder={person.state === "waiting" ? text({ en: "Message to the person. Needed if you decline.", de: "Nachricht an die Person. Nötig, wenn du ablehnst." }) : text({ en: "Message to the person", de: "Nachricht an die Person" })} className="field resize-y" />
          <div className="flex flex-wrap items-center gap-3">
            {person.state !== "in" && <button type="button" disabled={busy} onClick={() => void decide("in")} className="btn btn-sm btn-flow disabled:opacity-50">{text({ en: "Take in", de: "Aufnehmen" })}</button>}
            {person.state === "waiting" && <button type="button" disabled={busy || message.trim().length < 5} onClick={() => void decide("out")} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Decline", de: "Ablehnen" })}</button>}
            {person.state === "in" && <SureButton disabled={busy || message.trim().length < 5} question={text({ en: "End it? Accepted texts stay.", de: "Beenden? Angenommene Texte bleiben." })} yes={text({ en: "End", de: "Beenden" })} onYes={() => decide("out")}>{text({ en: "End the work", de: "Mitarbeit beenden" })}</SureButton>}
          </div>
        </div>
      )}
    </li>
  )
}

function Languages({ mayChange }: { mayChange: boolean }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<List>("/api/team/translations", {})
  const { run, busy } = useTeamAction()
  const [result, setResult] = useState("")
  const share = Math.round(ONLINE_FROM * 100)
  const take = async (language: Progress, more: Record<string, unknown>) => {
    const answer = await run<{ added: number; known: number; refused: number }>("/api/team/translations/import", "POST", { language: language.code, ...more })
    if (!answer) return
    setResult(`${language.name}: ${text({ en: `${answer.added} drafts read in, ${answer.known} skipped because they are translated or no longer needed, ${answer.refused} refused because they break a rule.`, de: `${answer.added} Entwürfe eingelesen, ${answer.known} übersprungen, weil es sie schon gibt oder niemand mehr braucht, ${answer.refused} abgelehnt, weil sie gegen eine Regel verstoßen.` })}`)
    await reload()
  }
  return (
    <State data={data} failed={failed} onRetry={reload}>
      <p className="mb-4 max-w-[70ch] text-foreground/70">{text({ en: `A language goes online for everybody as soon as ${share}% of its texts are accepted. Before that only translators and the team see it. The files hold everything accepted, ready for the next version. A file that you read in becomes drafts, which nobody sees until somebody has accepted them.`, de: `Eine Sprache geht für alle online, sobald ${share} % ihrer Texte angenommen sind. Vorher sehen sie nur die Übersetzer und das Team. Die Dateien enthalten alles Angenommene, fertig für die nächste Version. Aus einer Datei, die du einliest, werden Entwürfe. Die sieht niemand, bis jemand sie angenommen hat.` })}</p>
      <p role="status" className="mb-3 min-h-6">{result}</p>
      <ul>
        {data?.languages.map((entry) => (
          <li key={entry.code} className="grid gap-x-8 gap-y-3 border-t border-border/70 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div>
              <p className="text-lg font-semibold">{entry.name}{entry.online && <span className="ml-3 text-base font-normal text-primary">{text({ en: "online", de: "online" })}</span>}</p>
              <p className={cn("tabular-nums", entry.done >= entry.total ? "text-foreground" : "text-foreground/70")}>
                {text({ en: `${entry.done} of ${entry.total}`, de: `${entry.done} von ${entry.total}` })}
                {entry.waiting > 0 && `, ${text({ en: `${entry.waiting} to check`, de: `${entry.waiting} zu prüfen` })}`}
                {entry.drafts > 0 && `, ${text({ en: `${entry.drafts} drafts`, de: `${entry.drafts} Entwürfe` })}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {(["website", "bot"] as const).map((part) => <a key={part} download href={`/api/team/translations/export?language=${entry.code}&part=${part}`} className="text-primary underline underline-offset-4">{part === "bot" ? text({ en: "File for the bot", de: "Datei für den Bot" }) : text({ en: "File for the website", de: "Datei für die Website" })}</a>)}
              {mayChange && entry.done < entry.total && <ReadIn busy={busy} onFile={(texts) => take(entry, { texts })} onProblem={() => setResult(text({ en: "This is not a language file (JSON).", de: "Das ist keine Sprachdatei (JSON)." }))} />}
              {mayChange && entry.prepared > 0 && <button type="button" disabled={busy} onClick={() => void take(entry, { prepared: true })} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: `Take over ${entry.prepared} prepared drafts`, de: `${entry.prepared} vorbereitete Entwürfe übernehmen` })}</button>}
            </div>
          </li>
        ))}
      </ul>
    </State>
  )
}

/** Chooses a file, reads it in the browser and hands its texts on. */
function ReadIn({ busy, onFile, onProblem }: { busy: boolean; onFile: (_texts: Record<string, string>) => Promise<void>; onProblem: () => void }) {
  const text = useText()
  const input = useRef<HTMLInputElement>(null)
  const read = async (file: File | undefined) => {
    if (input.current) input.current.value = ""
    if (!file) return
    try {
      const texts: unknown = JSON.parse(await file.text())
      if (!texts || typeof texts !== "object" || Array.isArray(texts)) throw new Error("not a language file")
      await onFile(texts as Record<string, string>)
    } catch {
      onProblem()
    }
  }
  return (
    <>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={(event) => void read(event.target.files?.[0])} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Read in drafts", de: "Entwürfe einlesen" })}</button>
    </>
  )
}
