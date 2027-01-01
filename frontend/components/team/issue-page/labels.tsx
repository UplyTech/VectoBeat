"use client"

/** Labels and a new answer. */
import { useId, useState } from "react"
import type { IssueDetail } from "@/lib/team/github"
import { useText } from "@/lib/ui-language"
import { LabelDot } from "../issue-list"

export function Labels({ issue, busy, mayChange, onSave }: { issue: IssueDetail; busy: boolean; mayChange: boolean; onSave: (_labels: string[]) => Promise<void> }) {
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

export function Write({ issue, busy, onSend }: { issue: IssueDetail; busy: boolean; onSend: (_text: string) => Promise<boolean> }) {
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
