"use client"

import { useState } from "react"
import { Empty } from "@/components/panel/ui"
import type { Progress, WaitingSuggestion } from "@/lib/translations"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { Ago, AreaHeader, Choices, Heading, Pages, State, useTeamAction, useTeamData } from "../parts"

type List = { suggestions: WaitingSuggestion[]; languages: Progress[]; page: number; pages: number }

export function TranslationsTool({ mayChange }: { mayChange: boolean }) {
  const text = useText()
  const [state, setState] = useState<"waiting" | "accepted">("waiting")
  const [language, setLanguage] = useState("")
  const [page, setPage] = useState(0)
  const { data, failed, busy, reload } = useTeamData<List>("/api/team/translations", { state, language, page })
  const { run, busy: sending } = useTeamAction()
  const decide = async (id: string, step: "accept" | "decline", words?: string) => {
    const done = step === "accept" ? text({ en: "Accepted, visible within a minute", de: "Angenommen, in einer Minute zu sehen" }) : state === "accepted" ? text({ en: "Taken back", de: "Zurückgenommen" }) : text({ en: "Declined", de: "Abgelehnt" })
    if (await run(`/api/team/translations/${id}`, "PATCH", { step, words }, done)) await reload()
  }
  return (
    <>
      <AreaHeader area="translations" actions={<a href="/translate" className="btn btn-line">{text({ en: "Page for volunteers", de: "Seite für Freiwillige" })}</a>} />
      <div className="mb-3 flex flex-wrap items-center gap-x-8 gap-y-3">
        <Choices label={text({ en: "Status", de: "Stand" })} value={state} onChange={(value) => { setState(value); setPage(0) }} options={[{ value: "waiting", label: text({ en: "To check", de: "Zu prüfen" }) }, { value: "accepted", label: text({ en: "Accepted", de: "Angenommen" }) }]} />
        <select aria-label={text({ en: "Language", de: "Sprache" })} value={language} onChange={(event) => { setLanguage(event.target.value); setPage(0) }} className="field w-auto">
          <option value="">{text({ en: "Every language", de: "Jede Sprache" })}</option>
          {data?.languages.map((entry) => <option key={entry.code} value={entry.code}>{entry.waiting ? `${entry.name} (${entry.waiting})` : entry.name}</option>)}
        </select>
      </div>
      <State data={data} failed={failed} onRetry={reload}>
        {data?.suggestions.length === 0 && (
          <Empty title={state === "waiting" ? text({ en: "Nothing to check", de: "Nichts zu prüfen" }) : text({ en: "Nothing accepted yet", de: "Noch nichts angenommen" })}>
            {state === "waiting" ? text({ en: "New suggestions come from the page for volunteers.", de: "Neue Vorschläge kommen über die Seite für Freiwillige." }) : undefined}
          </Empty>
        )}
        <ul aria-busy={busy} className={busy ? "opacity-60" : undefined}>
          {data?.suggestions.map((entry) => <Suggestion key={entry.id} entry={entry} accepted={state === "accepted"} mayChange={mayChange} busy={sending} onDecide={decide} />)}
        </ul>
        {data && <Pages page={data.page} pages={data.pages} onChange={setPage} />}
        {data && <Languages languages={data.languages} />}
      </State>
    </>
  )
}

function Suggestion({ entry, accepted, mayChange, busy, onDecide }: { entry: WaitingSuggestion; accepted: boolean; mayChange: boolean; busy: boolean; onDecide: (_id: string, _step: "accept" | "decline", _words?: string) => Promise<void> }) {
  const text = useText()
  const [words, setWords] = useState(entry.words)
  const places = entry.parts.map((part) => (part === "bot" ? "Bot" : "Website")).join(", ")
  return (
    <li className="border-t border-border/70 py-5">
      <p className="text-foreground/65">{[entry.languageName, places, entry.name ?? text({ en: "without a name", de: "ohne Namen" })].filter(Boolean).join(", ")}, <Ago at={entry.at} /></p>
      <p lang="en" className="mt-1.5 max-w-[76ch] whitespace-pre-wrap break-words text-lg font-semibold">{entry.source}</p>
      {!accepted && entry.now && entry.now !== entry.words && <p className="mt-1 max-w-[76ch] break-words text-foreground/70">{text({ en: "Today: ", de: "Heute: " })}<span lang={entry.language}>{entry.now}</span></p>}
      {accepted || !mayChange ? (
        <p lang={entry.language} className="mt-2 max-w-[76ch] whitespace-pre-wrap break-words text-lg">{entry.words}</p>
      ) : (
        <textarea aria-label={text({ en: "Suggestion, can be corrected", de: "Vorschlag, lässt sich verbessern" })} lang={entry.language} rows={Math.min(6, 1 + Math.ceil(entry.words.length / 90))} maxLength={5000} value={words} onChange={(event) => setWords(event.target.value)} className="field mt-3 max-w-3xl resize-y text-lg" />
      )}
      {mayChange && (
        <div className="mt-3 flex flex-wrap gap-3">
          {!accepted && <button type="button" disabled={busy || !words.trim()} onClick={() => void onDecide(entry.id, "accept", words)} className="btn btn-sm btn-flow disabled:opacity-50">{words === entry.words ? text({ en: "Accept", de: "Annehmen" }) : text({ en: "Accept corrected", de: "Verbessert annehmen" })}</button>}
          <button type="button" disabled={busy} onClick={() => void onDecide(entry.id, "decline")} className="btn btn-sm btn-line disabled:opacity-50">{accepted ? text({ en: "Take back", de: "Zurücknehmen" }) : text({ en: "Decline", de: "Ablehnen" })}</button>
        </div>
      )}
    </li>
  )
}

function Languages({ languages }: { languages: Progress[] }) {
  const text = useText()
  return (
    <section className="mt-12">
      <Heading>{text({ en: "How far each language is", de: "Wie weit jede Sprache ist" })}</Heading>
      <p className="mb-4 max-w-[68ch] text-foreground/70">{text({ en: "Accepted texts are visible at once in languages the website already has. A new language appears as soon as its file is in the code. The files with everything accepted are here.", de: "Angenommene Texte sind in Sprachen, die es auf der Website schon gibt, sofort zu sehen. Eine neue Sprache erscheint, sobald ihre Datei im Code liegt. Die Dateien mit allem Angenommenen gibt es hier." })}</p>
      <table className="w-full max-w-3xl text-left">
        <thead className="sr-only"><tr><th>{text({ en: "Language", de: "Sprache" })}</th><th>{text({ en: "Translated", de: "Übersetzt" })}</th><th>{text({ en: "Files", de: "Dateien" })}</th></tr></thead>
        <tbody>
          {languages.map((entry) => (
            <tr key={entry.code} className="border-t border-border/70">
              <td className="py-3 pr-4 font-semibold">{entry.name}</td>
              <td className={cn("py-3 pr-4 tabular-nums", entry.done >= entry.total ? "text-foreground" : "text-foreground/70")}>{text({ en: `${entry.done} of ${entry.total}`, de: `${entry.done} von ${entry.total}` })}</td>
              <td className="py-3 text-right">
                {(["website", "bot"] as const).map((part) => <a key={part} download href={`/api/team/translations/export?language=${entry.code}&part=${part}`} className="ml-4 inline-block text-primary underline underline-offset-4">{part === "bot" ? "Bot" : "Website"}</a>)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
