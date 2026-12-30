"use client"

import { useState } from "react"
import Link from "next/link"
import { Empty } from "@/components/panel/ui"
import type { Words } from "@/lib/i18n/translate"
import type { ErrorPlace, ErrorRow } from "@/lib/team/sentry"
import { useLocale, useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Choices, SearchField, SetupHint, State, useTeamData } from "./parts"

export const PLACE_WORDS: Record<ErrorPlace, Words> = {
  web: { en: "Website", de: "Website" },
  bot: { en: "Bot", de: "Bot" },
  other: { en: "Other", de: "Anderes" },
}
const NAMES: Record<string, Words> = {
  SENTRY_AUTH_TOKEN: { en: "Access key from Sentry that may read and change errors", de: "Zugangsschlüssel von Sentry, der Fehler lesen und ändern darf" },
  SENTRY_ORG: { en: "Short name of the organization in Sentry", de: "Kurzname der Organisation in Sentry" },
  SENTRY_PROJECTS: { en: "Short names of the projects, website first, then the bot, with a comma in between", de: "Kurznamen der Projekte, erst die Website, dann der Bot, mit Komma dazwischen" },
}
type List = { errors: ErrorRow[]; next: string | null; missing: string[] }

export function ErrorList() {
  const text = useText()
  const locale = useLocale()
  const [state, setState] = useState<"unresolved" | "resolved">("unresolved")
  const [project, setProject] = useState<"all" | "web" | "bot">("all")
  const [sort, setSort] = useState<"last" | "often">("last")
  const [q, setQ] = useState("")
  // Sentry has no page numbers, only a mark for where to go on.
  const [marks, setMarks] = useState<string[]>([])
  const { data, failed, busy, reload } = useTeamData<List>("/api/team/errors", { state, project, sort, q, cursor: marks.at(-1) })
  const from = <V,>(set: (_value: V) => void) => (value: V) => {
    set(value)
    setMarks([])
  }
  const missing = data?.missing ?? []
  return (
    <>
      <AreaHeader area="errors" />
      <SetupHint names={missing.map((name) => ({ name, what: NAMES[name] }))}>
        {text({ en: "Sentry collects what breaks. Once it is connected, the errors of website and bot appear here.", de: "Sentry sammelt, was kaputtgeht. Sobald es verbunden ist, stehen die Fehler von Website und Bot hier." })}
      </SetupHint>
      {missing.length === 0 && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-x-8 gap-y-3">
            <Choices label={text({ en: "Status", de: "Stand" })} value={state} onChange={from(setState)} options={[{ value: "unresolved", label: text({ en: "Open", de: "Offen" }) }, { value: "resolved", label: text({ en: "Solved", de: "Gelöst" }) }]} />
            <div className="flex flex-wrap gap-3">
              <select aria-label={text({ en: "Where", de: "Wo" })} value={project} onChange={(event) => from(setProject)(event.target.value as typeof project)} className="field w-auto">
                <option value="all">{text({ en: "Website and bot", de: "Website und Bot" })}</option>
                <option value="web">{text({ en: "Website only", de: "Nur Website" })}</option>
                <option value="bot">{text({ en: "Bot only", de: "Nur Bot" })}</option>
              </select>
              <select aria-label={text({ en: "Order", de: "Reihenfolge" })} value={sort} onChange={(event) => from(setSort)(event.target.value as typeof sort)} className="field w-auto">
                <option value="last">{text({ en: "Most recent first", de: "Das Neueste zuerst" })}</option>
                <option value="often">{text({ en: "Most frequent first", de: "Das Häufigste zuerst" })}</option>
              </select>
            </div>
            <SearchField label={text({ en: "Words from the message", de: "Wörter aus der Meldung" })} value={q} onChange={from(setQ)} />
          </div>
          <State data={data} failed={failed} onRetry={reload}>
            {data?.errors.length === 0 && (
              <Empty title={q ? text({ en: "Nothing found", de: "Nichts gefunden" }) : state === "resolved" ? text({ en: "Nothing solved in the last two weeks", de: "In den letzten zwei Wochen nichts gelöst" }) : text({ en: "Nothing is broken", de: "Nichts ist kaputt" })} mood={q ? "search" : "sleep"}>
                {!q && state === "unresolved" ? text({ en: "No open error in the last two weeks.", de: "Kein offener Fehler in den letzten zwei Wochen." }) : undefined}
              </Empty>
            )}
            <ul aria-busy={busy} className={busy ? "opacity-60" : undefined}>
              {data?.errors.map((error) => (
                <li key={error.id} className="border-t border-border/70">
                  <Link href={`/control-panel/admin/errors/${error.id}`} className="group grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <span className="min-w-0">
                      <span className="line-clamp-2 break-words text-lg font-semibold group-hover:text-primary">{error.title}</span>
                      <span className="mt-0.5 block truncate text-foreground/65">{[text(PLACE_WORDS[error.place]), error.where].filter(Boolean).join(", ")}</span>
                    </span>
                    <span className="text-foreground/60 sm:text-right">
                      <Times count={error.times} locale={locale} />, <Ago at={error.last} />
                      <span className="block">{error.assignee?.name || text({ en: "nobody in charge", de: "niemand zuständig" })}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {(marks.length > 0 || data?.next) && (
              <nav aria-label={text({ en: "Pages", de: "Seiten" })} className="mt-6 flex gap-3">
                <button type="button" disabled={busy || marks.length === 0} onClick={() => setMarks(marks.slice(0, -1))} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Back", de: "Zurück" })}</button>
                <button type="button" disabled={busy || !data?.next} onClick={() => data?.next && setMarks([...marks, data.next])} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "More", de: "Weitere" })}</button>
              </nav>
            )}
          </State>
        </>
      )}
    </>
  )
}

export function Times({ count, locale }: { count: number; locale: string }) {
  const text = useText()
  const number = count.toLocaleString(locale)
  return <span className="tabular-nums">{count === 1 ? text({ en: "once", de: "einmal" }) : text({ en: `${number} times`, de: `${number}-mal` })}</span>
}
