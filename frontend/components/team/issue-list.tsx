"use client"

import { useState } from "react"
import Link from "next/link"
import { Empty } from "@/components/panel/ui"
import type { IssueRow } from "@/lib/team/github"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Choices, Pages, SearchField, SetupHint, State, useTeamData } from "./parts"

type List = { items: IssueRow[]; page: number; pages: number; labels: Array<{ name: string; color: string }>; missing: string[] }

/** A label keeps its colour from GitHub as a dot, so that every colour stays readable on the dark ground. */
export const LabelDot = ({ name, color }: { name: string; color: string }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
    <span aria-hidden className="size-2.5 rounded-full ring-1 ring-foreground/25" style={{ backgroundColor: `#${color}` }} />{name}
  </span>
)

export function IssueList({ start, mayChange }: { start: "issues" | "pulls"; mayChange: boolean }) {
  const text = useText()
  const [show, setShow] = useState(start)
  const [state, setState] = useState<"open" | "closed" | "all">("open")
  const [label, setLabel] = useState("")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const { data, failed, busy, reload } = useTeamData<List>("/api/team/github", { show, state, label, q, page })
  const from = <V,>(set: (_value: V) => void) => (value: V) => {
    set(value)
    setPage(0)
  }
  const missing = data?.missing ?? []
  return (
    <>
      <AreaHeader area="github" actions={mayChange && missing.length === 0 && data && <Link href="/control-panel/admin/github/new" className="btn btn-line">{text({ en: "New task", de: "Neue Aufgabe" })}</Link>} />
      <SetupHint names={missing.map((name) => ({ name, what: { en: "Access key from GitHub, only for the repository UplyTech/VectoBeat", de: "Zugangsschlüssel von GitHub, nur für das Repository UplyTech/VectoBeat" } }))}>
        {text({ en: "Once GitHub is connected, open tasks and changes to the code appear here, and you can answer them without leaving the panel.", de: "Sobald GitHub verbunden ist, stehen offene Aufgaben und Änderungen am Code hier, und du kannst sie beantworten, ohne das Panel zu verlassen." })}
      </SetupHint>
      {missing.length === 0 && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-x-8 gap-y-3">
            <Choices label={text({ en: "What", de: "Was" })} value={show} onChange={from(setShow)} options={[{ value: "issues", label: text({ en: "Tasks", de: "Aufgaben" }) }, { value: "pulls", label: text({ en: "Changes to the code", de: "Änderungen am Code" }) }]} />
            <div className="flex flex-wrap gap-3">
              <select aria-label={text({ en: "Status", de: "Stand" })} value={state} onChange={(event) => from(setState)(event.target.value as typeof state)} className="field w-auto">
                <option value="open">{text({ en: "Open", de: "Offen" })}</option>
                <option value="closed">{text({ en: "Closed", de: "Geschlossen" })}</option>
                <option value="all">{text({ en: "All", de: "Alle" })}</option>
              </select>
              <select aria-label="Label" value={label} onChange={(event) => from(setLabel)(event.target.value)} className="field w-auto max-w-56">
                <option value="">{text({ en: "Every label", de: "Jedes Label" })}</option>
                {data?.labels.map((entry) => <option key={entry.name} value={entry.name}>{entry.name}</option>)}
              </select>
            </div>
            <SearchField label={text({ en: "Words from title or text", de: "Wörter aus Titel oder Text" })} value={q} onChange={from(setQ)} />
          </div>
          <State data={data} failed={failed} onRetry={reload}>
            {data?.items.length === 0 && (
              <Empty title={q || label ? text({ en: "Nothing found", de: "Nichts gefunden" }) : text({ en: "Nothing here", de: "Hier ist nichts" })} mood={q || label ? "search" : "sleep"}>
                {!q && !label && state === "open" ? (show === "pulls" ? text({ en: "No change waits to be checked.", de: "Keine Änderung wartet auf Prüfung." }) : text({ en: "Every task is done.", de: "Alle Aufgaben sind erledigt." })) : undefined}
              </Empty>
            )}
            <ul aria-busy={busy} className={busy ? "opacity-60" : undefined}>
              {data?.items.map((issue) => (
                <li key={issue.number} className="border-t border-border/70">
                  <Link href={`/control-panel/admin/github/${issue.number}`} className="group grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <span className="min-w-0">
                      <span className="break-words text-lg font-semibold group-hover:text-primary">{issue.title}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-4 text-foreground/65">
                        <span>#{issue.number}, {issue.author}{issue.draft && text({ en: ", still a draft", de: ", noch ein Entwurf" })}</span>
                        {issue.labels.map((entry) => <LabelDot key={entry.name} {...entry} />)}
                      </span>
                    </span>
                    <span className="text-foreground/60 sm:text-right">
                      <Ago at={issue.updated} />
                      <span className="ml-3 sm:ml-0 sm:block">
                        {!issue.open ? (issue.merged ? text({ en: "taken over", de: "übernommen" }) : text({ en: "closed", de: "geschlossen" })) : issue.comments === 0 ? text({ en: "no comment", de: "kein Kommentar" }) : issue.comments === 1 ? text({ en: "1 comment", de: "1 Kommentar" }) : text({ en: `${issue.comments} comments`, de: `${issue.comments} Kommentare` })}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {data && <Pages page={data.page} pages={data.pages} onChange={setPage} />}
          </State>
        </>
      )}
    </>
  )
}
