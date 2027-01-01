"use client"

/** Own suggestions. */
import { useCallback, useEffect, useState } from "react"
import { useCommunity } from "@/components/community/use-community"
import { Empty, ViewHeader } from "@/components/panel/ui"
import type { Words } from "@/lib/i18n/translate"
import type { OwnSuggestion, Progress } from "@/lib/translations"
import { useText } from "@/lib/ui-language"

const STATES: Record<OwnSuggestion["status"], Words> = {
  waiting: { en: "waits for us", de: "wartet auf uns" },
  accepted: { en: "in use", de: "im Einsatz" },
  replaced: { en: "accepted, by now somebody has improved it", de: "angenommen, inzwischen hat es jemand verbessert" },
  declined: { en: "declined", de: "abgelehnt" },
}

/** Everything the person has suggested in this language, with the answer of the team. */
export function Mine({ language }: { language: Progress }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [state, setState] = useState("")
  const [page, setPage] = useState(0)
  const [list, setList] = useState<{ suggestions: OwnSuggestion[]; page: number; pages: number } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const load = useCallback(async () => {
    try {
      setList(await ask("/api/translate", { data: { mine: "1", language: language.code, state, page } }))
      setFailed(null)
    } catch (error) {
      setFailed(problem(error))
    }
  }, [ask, problem, language.code, state, page])
  useEffect(() => void load(), [load])
  const withdraw = async (id: string) => {
    try {
      await ask("/api/translate", { method: "DELETE", data: { id } })
      await load()
    } catch (error) {
      setFailed(problem(error))
    }
  }
  return (
    <>
      <ViewHeader title={text({ en: "Your suggestions", de: "Deine Vorschläge" })} intro={text({ en: "What became of them, the latest first.", de: "Was daraus geworden ist, das Neueste zuerst." })} />
      <select aria-label={text({ en: "Status", de: "Stand" })} value={state} onChange={(event) => { setState(event.target.value); setPage(0) }} className="field mb-4 w-auto">
        <option value="">{text({ en: "All", de: "Alle" })}</option>
        <option value="waiting">{text({ en: "Waiting for us", de: "Warten auf uns" })}</option>
        <option value="accepted">{text({ en: "Accepted", de: "Angenommen" })}</option>
        <option value="declined">{text({ en: "Declined", de: "Abgelehnt" })}</option>
      </select>
      {failed && <p role="alert" className="mb-4 text-amber-300">{failed}</p>}
      {!list && !failed && <p role="status" className="text-foreground/65">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {list?.suggestions.length === 0 && <Empty title={text({ en: "Nothing here yet", de: "Hier ist noch nichts" })}>{text({ en: "Choose a part in the menu and start with the first sentence.", de: "Such dir im Menü einen Bereich aus und fang mit dem ersten Satz an." })}</Empty>}
      <ul>
        {list?.suggestions.map((entry) => (
          <li key={entry.id} className="border-t border-border/70 py-4">
            <p lang="en" className="max-w-[76ch] whitespace-pre-wrap break-words text-foreground/70">{entry.source}</p>
            <p lang={entry.language} className="mt-1 max-w-[76ch] whitespace-pre-wrap break-words text-lg font-semibold">{entry.words}</p>
            <p className="mt-1.5 text-foreground/65">{text(STATES[entry.status])}{entry.gone && entry.status !== "accepted" ? `, ${text({ en: "the original is gone", de: "das Original gibt es nicht mehr" })}` : ""}</p>
            {entry.reason && <p className="mt-1.5 max-w-[70ch] break-words border-l-2 border-amber-300 pl-4">{entry.reason}</p>}
            {(entry.status === "waiting" || entry.status === "declined") && <button type="button" onClick={() => void withdraw(entry.id)} className="btn btn-sm btn-line mt-3">{entry.status === "waiting" ? text({ en: "Take back", de: "Zurücknehmen" }) : text({ en: "Remove", de: "Entfernen" })}</button>}
          </li>
        ))}
      </ul>
      {list && list.pages > 1 && (
        <nav aria-label={text({ en: "Pages", de: "Seiten" })} className="mt-6 flex items-center gap-4">
          <button type="button" disabled={list.page === 0} onClick={() => setPage(list.page - 1)} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Newer", de: "Neuere" })}</button>
          <span className="tabular-nums text-foreground/65">{text({ en: `${list.page + 1} of ${list.pages}`, de: `${list.page + 1} von ${list.pages}` })}</span>
          <button type="button" disabled={list.page + 1 >= list.pages} onClick={() => setPage(list.page + 1)} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Older", de: "Ältere" })}</button>
        </nav>
      )}
    </>
  )
}
