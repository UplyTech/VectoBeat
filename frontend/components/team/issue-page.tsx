"use client"

import { useId, useState } from "react"
import { Check, CircleSlash, Clock, X } from "lucide-react"
import type { CheckResult, IssueDetail } from "@/lib/team/github"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { LabelDot } from "./issue-list"
import { IssueText } from "./issue-text"
import { Ago, BackLink, Heading, State, SureButton, useTeamAction, useTeamData } from "./parts"

type Rights = { mayChange: boolean; mayMerge: boolean }

export function IssuePage({ number, ...rights }: { number: string } & Rights) {
  const text = useText()
  const { data, failed, reload } = useTeamData<IssueDetail>(`/api/team/github/${number}`)
  return (
    <>
      <BackLink href={`/control-panel/admin/github${data?.pull ? "?show=pulls" : ""}`}>{data?.pull ? text({ en: "All changes", de: "Alle Änderungen" }) : text({ en: "All tasks", de: "Alle Aufgaben" })}</BackLink>
      <State data={data} failed={failed} onRetry={reload}>
        {data && <Detail issue={data} reload={reload} {...rights} />}
      </State>
    </>
  )
}

function Detail({ issue, reload, mayChange, mayMerge }: { issue: IssueDetail; reload: () => Promise<void> } & Rights) {
  const text = useText()
  const { run, busy } = useTeamAction()
  const path = `/api/team/github/${issue.number}`
  const change = async (fields: Record<string, unknown>, done: string) => {
    if (await run(path, "PATCH", fields, done)) await reload()
  }
  const stand = issue.pull?.merged ? text({ en: "taken over", de: "übernommen" }) : issue.open ? (issue.pull?.draft ? text({ en: "still a draft", de: "noch ein Entwurf" }) : text({ en: "open", de: "offen" })) : text({ en: "closed", de: "geschlossen" })
  return (
    <div className="grid items-start gap-x-12 gap-y-9 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-extrabold sm:text-3xl">{issue.title}</h1>
        <p className="mt-2 text-foreground/65">#{issue.number}, {stand}, {text({ en: "by", de: "von" })} {issue.author}, <Ago at={issue.at} /></p>
        <div className="mt-6">{issue.body.trim() ? <IssueText>{issue.body}</IssueText> : <p className="text-foreground/60">{text({ en: "No description.", de: "Keine Beschreibung." })}</p>}</div>
        {issue.pull && <Pull issue={issue} pull={issue.pull} reload={reload} mayMerge={mayMerge} />}
        <Heading>{text({ en: "Comments", de: "Kommentare" })}</Heading>
        {issue.older > 0 && issue.link && <p className="mb-4 text-foreground/65">{text({ en: "Older comments are on GitHub.", de: "Ältere Kommentare stehen auf GitHub." })}</p>}
        {issue.comments.length === 0 && <p className="text-foreground/60">{text({ en: "Nobody has written anything yet.", de: "Noch hat niemand etwas geschrieben." })}</p>}
        <ol className="space-y-7">
          {issue.comments.map((comment) => (
            <li key={comment.id} className="border-l-2 border-border pl-4 sm:pl-5">
              <p className="mb-1.5 text-foreground/65"><span className="font-semibold text-foreground">{comment.name}</span>, <Ago at={comment.at} /></p>
              <IssueText>{comment.body}</IssueText>
            </li>
          ))}
        </ol>
        {mayChange && <Write issue={issue} busy={busy} onSend={async (words) => Boolean(await run(path, "POST", { text: words }, text({ en: "Comment is on GitHub", de: "Kommentar steht auf GitHub" }))) && (await reload(), true)} />}
      </div>
      <aside className="grid content-start gap-7 md:max-w-sm xl:max-w-none">
        {mayChange && !issue.pull?.merged && (
          <div className="flex flex-wrap gap-3 xl:grid">
            {issue.open ? (
              <>
                <button type="button" disabled={busy} onClick={() => void change({ state: "closed", reason: "completed" }, text({ en: "Closed", de: "Geschlossen" }))} className="btn btn-line disabled:opacity-50">{issue.pull ? text({ en: "Close without taking over", de: "Schließen, ohne zu übernehmen" }) : text({ en: "Close as done", de: "Als erledigt schließen" })}</button>
                {!issue.pull && <button type="button" disabled={busy} onClick={() => void change({ state: "closed", reason: "not_planned" }, text({ en: "Closed", de: "Geschlossen" }))} className="btn btn-line disabled:opacity-50">{text({ en: "Close, we won't do it", de: "Schließen, machen wir nicht" })}</button>}
              </>
            ) : (
              <button type="button" disabled={busy} onClick={() => void change({ state: "open" }, text({ en: "Open again", de: "Wieder offen" }))} className="btn btn-line disabled:opacity-50">{text({ en: "Open it again", de: "Wieder öffnen" })}</button>
            )}
          </div>
        )}
        <Labels key={issue.labels.map((label) => label.name).join()} issue={issue} busy={busy} mayChange={mayChange} onSave={(labels) => change({ labels }, text({ en: "Labels saved", de: "Labels gespeichert" }))} />
        {issue.link && <a href={issue.link} target="_blank" rel="noopener noreferrer" className="justify-self-start text-foreground/70 underline underline-offset-4 hover:text-primary">{text({ en: "Look at it on GitHub", de: "Auf GitHub ansehen" })}</a>}
      </aside>
    </div>
  )
}

const CHECKS: Record<CheckResult, { words: Words; Icon: typeof Check; className: string }> = {
  good: { words: { en: "passed", de: "bestanden" }, Icon: Check, className: "text-emerald-400" },
  bad: { words: { en: "failed", de: "fehlgeschlagen" }, Icon: X, className: "text-red-400" },
  running: { words: { en: "still running", de: "läuft noch" }, Icon: Clock, className: "text-amber-300" },
  skipped: { words: { en: "skipped", de: "übersprungen" }, Icon: CircleSlash, className: "text-foreground/50" },
}

function Pull({ issue, pull, reload, mayMerge }: { issue: IssueDetail; pull: NonNullable<IssueDetail["pull"]>; reload: () => Promise<void>; mayMerge: boolean }) {
  const text = useText()
  const { run, busy } = useTeamAction()
  const green = pull.checksKnown && pull.checks.length > 0 && pull.checks.every((check) => check.result === "good" || check.result === "skipped")
  const merge = async () => {
    await run(`/api/team/github/${issue.number}/merge`, "POST", { sha: pull.sha, sure: true }, text({ en: `Taken over into ${pull.into}`, de: `In ${pull.into} übernommen` }))
    // Also after a refusal: the reason is usually that something has changed.
    await reload()
  }
  return (
    <section className="mt-10">
      <Heading>{text({ en: "Checks", de: "Prüfungen" })}</Heading>
      <p className="text-foreground/75">
        {text({
          en: `${pull.files === 1 ? "1 file" : `${pull.files} files`}, ${pull.added} lines more and ${pull.removed} fewer, from ${pull.from} into ${pull.into}.`,
          de: `${pull.files === 1 ? "1 Datei" : `${pull.files} Dateien`}, ${pull.added} Zeilen dazu und ${pull.removed} weg, von ${pull.from} nach ${pull.into}.`,
        })}
      </p>
      {!pull.checksKnown && <p className="mt-2 text-amber-300">{text({ en: "The results could not be read. The access key may lack the right to read checks.", de: "Die Ergebnisse ließen sich nicht lesen. Vielleicht fehlt dem Zugangsschlüssel das Recht, Prüfungen zu lesen." })}</p>}
      {pull.checksKnown && pull.checks.length === 0 && <p className="mt-2 text-foreground/60">{text({ en: "No check has run for this change.", de: "Für diese Änderung ist keine Prüfung gelaufen." })}</p>}
      <ul className="mt-3">
        {pull.checks.map((check, index) => {
          const { words, Icon, className } = CHECKS[check.result]
          return (
            <li key={index} className="flex items-center gap-3 border-t border-border/70 py-2.5">
              <Icon aria-hidden size={18} className={cn("shrink-0", className)} />
              <span className="min-w-0 flex-1 break-words">{check.link ? <a href={check.link} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">{check.name}</a> : check.name}</span>
              <span className="text-foreground/65">{text(words)}</span>
            </li>
          )
        })}
      </ul>
      {issue.open && pull.fits === false && <p className="mt-4 text-amber-300">{text({ en: "This change contradicts the current code. That has to be solved on GitHub first.", de: "Diese Änderung widerspricht dem aktuellen Code. Das muss zuerst auf GitHub gelöst werden." })}</p>}
      {issue.open && !pull.draft && mayMerge && pull.fits !== false && (
        <div className="mt-5">
          <SureButton
            disabled={busy}
            className="btn btn-flow"
            question={green ? text({ en: `Take over into ${pull.into}?`, de: `In ${pull.into} übernehmen?` }) : text({ en: `Not every check has passed. Take over into ${pull.into} anyway?`, de: `Nicht alle Prüfungen sind bestanden. Trotzdem in ${pull.into} übernehmen?` })}
            yes={text({ en: "Yes, take over", de: "Ja, übernehmen" })}
            onYes={merge}
          >
            {text({ en: "Take over this change", de: "Änderung übernehmen" })}
          </SureButton>
        </div>
      )}
      {issue.open && !mayMerge && <p className="mt-4 text-foreground/60">{text({ en: "Only the owner takes over changes.", de: "Änderungen übernimmt nur der Besitzer." })}</p>}
    </section>
  )
}

function Labels({ issue, busy, mayChange, onSave }: { issue: IssueDetail; busy: boolean; mayChange: boolean; onSave: (_labels: string[]) => Promise<void> }) {
  const text = useText()
  const before = issue.labels.map((label) => label.name)
  const [chosen, setChosen] = useState(before)
  const changed = chosen.length !== before.length || chosen.some((name) => !before.includes(name))
  return (
    <section>
      <h2 className="font-sans text-lg font-semibold tracking-normal">Labels</h2>
      {!mayChange || issue.allLabels.length === 0 ? (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{issue.labels.length ? issue.labels.map((label) => <LabelDot key={label.name} {...label} />) : <span className="text-foreground/60">{text({ en: "None", de: "Keine" })}</span>}</p>
      ) : (
        <>
          <ul className="mt-2 max-h-72 overflow-y-auto pr-2">
            {issue.allLabels.map((label) => (
              <li key={label.name}>
                <label className="flex min-h-9 cursor-pointer items-center gap-3 hover:text-primary">
                  <input type="checkbox" checked={chosen.includes(label.name)} onChange={(event) => setChosen(event.target.checked ? [...chosen, label.name] : chosen.filter((name) => name !== label.name))} className="size-4 accent-primary" />
                  <LabelDot {...label} />
                </label>
              </li>
            ))}
          </ul>
          {changed && <button type="button" disabled={busy} onClick={() => void onSave(chosen)} className="btn btn-sm btn-line mt-3 disabled:opacity-50">{text({ en: "Save labels", de: "Labels speichern" })}</button>}
        </>
      )}
    </section>
  )
}

function Write({ issue, busy, onSend }: { issue: IssueDetail; busy: boolean; onSend: (_text: string) => Promise<boolean> }) {
  const text = useText()
  const id = useId()
  const [draft, setDraft] = useState("")
  return (
    <form
      className="mt-8 border-t border-border pt-6"
      onSubmit={async (event) => {
        event.preventDefault()
        if (await onSend(draft)) setDraft("")
      }}
    >
      <label htmlFor={id} className="text-lg font-semibold">{issue.pull ? text({ en: "Write something about this change", de: "Etwas zu dieser Änderung schreiben" }) : text({ en: "Write something about this task", de: "Etwas zu dieser Aufgabe schreiben" })}</label>
      <p className="mt-1 text-foreground/65">{text({ en: "Everybody who can see the repository reads this. No names or addresses of customers, please.", de: "Das liest jeder, der das Repository sehen kann. Bitte keine Namen oder Adressen von Kunden." })}</p>
      <textarea id={id} rows={5} maxLength={60_000} value={draft} onChange={(event) => setDraft(event.target.value)} className="field mt-3 resize-y" />
      <button type="submit" disabled={busy || !draft.trim()} className="btn btn-flow mt-3 disabled:opacity-50">{text({ en: "Comment", de: "Kommentieren" })}</button>
    </form>
  )
}
