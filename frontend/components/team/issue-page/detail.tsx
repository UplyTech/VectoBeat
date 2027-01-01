"use client"

/** Text, state and answers. */
import type { IssueDetail } from "@/lib/team/github"
import { useText } from "@/lib/ui-language"
import { IssueText } from "../issue-text"
import { Ago, Heading, useTeamAction } from "../parts"
import { Pull } from "./pull"
import { Write, Labels } from "./labels"

export type Rights = { mayChange: boolean; mayMerge: boolean }

export function Detail({ issue, reload, mayChange, mayMerge }: { issue: IssueDetail; reload: () => Promise<void> } & Rights) {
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
