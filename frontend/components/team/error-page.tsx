"use client"

import { useState } from "react"
import Link from "next/link"
import type { ErrorDetail } from "@/lib/team/sentry"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { PLACE_WORDS, Times } from "./error-list"
import { Ago, BackLink, Heading, Labelled, State, useTeamAction, useTeamData } from "./parts"

export function ErrorPage({ id, mayReport }: { id: string; mayReport: boolean }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<ErrorDetail>(`/api/team/errors/${id}`)
  return (
    <>
      <BackLink href="/control-panel/admin/errors">{text({ en: "All errors", de: "Alle Fehler" })}</BackLink>
      <State data={data} failed={failed} onRetry={reload}>
        {data && <Detail error={data} reload={reload} mayReport={mayReport} />}
      </State>
    </>
  )
}

function Detail({ error, reload, mayReport }: { error: ErrorDetail; reload: () => Promise<void>; mayReport: boolean }) {
  const text = useText()
  const locale = useLocale()
  const { run, busy } = useTeamAction()
  const change = async (fields: Record<string, unknown>, done: string) => {
    if (await run(`/api/team/errors/${error.id}`, "PATCH", fields, done)) await reload()
  }
  return (
    <div className="grid items-start gap-x-12 gap-y-9 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-extrabold sm:text-3xl">{error.title}</h1>
        <p className="mt-3 max-w-[64ch] text-lg text-foreground/75">
          {text(PLACE_WORDS[error.place])}{error.where && <>, <span className="break-all">{error.where}</span></>}. <Times count={error.times} locale={locale} />{error.affected > 0 && text({ en: `, ${error.affected} affected`, de: error.affected === 1 ? ", eine Person betroffen" : `, ${error.affected} Personen betroffen` })}.
        </p>
        <p className="mt-1 text-foreground/60">{text({ en: "Last ", de: "Zuletzt " })}<Ago at={error.last} />{text({ en: ", for the first time ", de: ", zum ersten Mal " })}<Ago at={error.first} /></p>
        <Heading>{text({ en: "Where it broke", de: "Wo es passiert ist" })}</Heading>
        {error.traces.length === 0 && <p className="text-foreground/65">{text({ en: "Sentry has no trace for this error.", de: "Zu diesem Fehler hat Sentry keine Spur." })}</p>}
        {error.traces.map((trace, index) => <Trace key={index} trace={trace} cause={index > 0} />)}
      </div>
      <aside className="grid gap-5 md:max-w-sm xl:max-w-none">
        <button type="button" disabled={busy} onClick={() => void change({ state: error.solved ? "unresolved" : "resolved" }, error.solved ? text({ en: "Open again", de: "Wieder offen" }) : text({ en: "Marked as solved", de: "Als gelöst markiert" }))} className={cn("btn disabled:opacity-50", error.solved ? "btn-line" : "btn-flow")}>
          {error.solved ? text({ en: "Open it again", de: "Wieder öffnen" }) : text({ en: "Mark as solved", de: "Als gelöst markieren" })}
        </button>
        <Labelled label={text({ en: "In charge", de: "Zuständig" })} hint={error.people.length === 0 ? text({ en: "To choose somebody, the access key also needs the right to read members.", de: "Um jemanden auszuwählen, braucht der Zugangsschlüssel auch das Recht, Mitglieder zu lesen." }) : undefined}>
          <select value={error.assignee?.id ?? ""} disabled={busy || error.people.length === 0} onChange={(event) => void change({ person: event.target.value || null }, text({ en: "Saved", de: "Gespeichert" }))} className="field disabled:opacity-60">
            <option value="">{text({ en: "Nobody yet", de: "Noch niemand" })}</option>
            {error.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            {error.assignee && !error.people.some((person) => person.id === error.assignee?.id) && <option value={error.assignee.id}>{error.assignee.name}</option>}
          </select>
        </Labelled>
        {error.issues.map((issue) => <Link key={issue} href={`/control-panel/admin/github/${issue}`} className="text-primary underline underline-offset-4">{text({ en: `Task #${issue}`, de: `Aufgabe #${issue}` })}</Link>)}
        {mayReport && <Link href={`/control-panel/admin/github/new?error=${error.id}`} className="btn btn-line">{text({ en: "Make a task on GitHub", de: "Aufgabe auf GitHub anlegen" })}</Link>}
        {error.link && <a href={error.link} target="_blank" rel="noopener noreferrer" className="text-foreground/70 underline underline-offset-4 hover:text-primary">{text({ en: "Look at it in Sentry", de: "In Sentry ansehen" })}</a>}
      </aside>
    </div>
  )
}

function Trace({ trace, cause }: { trace: ErrorDetail["traces"][number]; cause: boolean }) {
  const text = useText()
  const own = trace.frames.filter((frame) => frame.own)
  const [all, setAll] = useState(own.length === 0)
  const shown = all ? trace.frames : own
  return (
    <section className="mb-9">
      {cause && <p className="mb-2 text-foreground/65">{text({ en: "Before that:", de: "Davor:" })}</p>}
      <p className="break-words font-mono text-[15px]"><span className="font-semibold text-primary">{trace.type}</span>{trace.message && `: ${trace.message}`}</p>
      <ol className="mt-4">
        {shown.map((frame, index) => (
          <li key={index} className="border-t border-border/70 py-3">
            <p className="break-all font-mono text-[15px]">
              {frame.file}{frame.line !== null && <span className="text-primary">:{frame.line}</span>}
              {frame.call && <span className="text-foreground/60"> {frame.call}</span>}
            </p>
            {frame.own && index < 3 && frame.code.length > 0 && (
              <pre tabIndex={0} className="mt-2.5 overflow-x-auto rounded-lg bg-black/40 py-3 text-sm leading-6">
                {frame.code.map((row) => <span key={row.line} className={cn("block w-max min-w-full px-3.5", row.line === frame.line ? "bg-primary/20" : "text-foreground/65")}><span className="mr-4 inline-block w-9 select-none text-right text-foreground/45">{row.line}</span>{row.text}</span>)}
              </pre>
            )}
          </li>
        ))}
      </ol>
      {own.length > 0 && own.length < trace.frames.length && (
        <button type="button" onClick={() => setAll(!all)} className="btn btn-sm btn-line mt-3">{all ? text({ en: "Only our code", de: "Nur unser Code" }) : text({ en: "Also show the libraries", de: "Auch die Bibliotheken zeigen" })}</button>
      )}
    </section>
  )
}
