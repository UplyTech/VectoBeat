"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ViewHeader } from "@/components/panel/ui"
import type { ErrorDetail } from "@/lib/team/sentry"
import type { TicketDetail } from "@/lib/team/tickets"
import { useText } from "@/lib/ui-language"
import { LabelDot } from "./issue-list"
import { BackLink, Labelled, State, useTeamAction, useTeamData } from "./parts"

type Origin = { ticket?: string; error?: string }

/** A new task, empty or prefilled from a ticket or an error. */
export function NewIssue({ ticket, error, mayAnything }: Origin & { mayAnything: boolean }) {
  const text = useText()
  if (ticket) return <FromTicket ticket={ticket} />
  if (error) return <FromError error={error} />
  if (mayAnything) return <Form title="" body="" back={{ href: "/control-panel/admin/github", label: text({ en: "All tasks", de: "Alle Aufgaben" }) }} />
  return <p className="text-lg text-foreground/75">{text({ en: "You open tasks from a ticket. The button for it is on the right of each ticket.", de: "Aufgaben legst du aus einem Ticket heraus an. Der Knopf dafür steht rechts neben jedem Ticket." })}</p>
}

const here = (path: string) => `${window.location.origin}${path}`

function FromTicket({ ticket }: { ticket: string }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<TicketDetail>(`/api/team/tickets/${ticket}`)
  const path = `/control-panel/admin/tickets/${ticket}`
  return (
    <State data={data} failed={failed} onRetry={reload}>
      {/* The words of the customer are not copied: they often hold names, and the repository has other readers. */}
      {data && <Form title={data.ticket.subject ?? ""} body={text({ en: `What happens:\n\n\nHow it should be:\n\n\nFrom a ticket (only for the team): ${here(path)}`, de: `Was passiert:\n\n\nWie es sein sollte:\n\n\nAus einem Ticket (nur fürs Team): ${here(path)}` })} origin={{ ticket }} back={{ href: path, label: text({ en: "Back to the ticket", de: "Zurück zum Ticket" }) }} />}
    </State>
  )
}

function FromError({ error }: { error: string }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<ErrorDetail>(`/api/team/errors/${error}`)
  const path = `/control-panel/admin/errors/${error}`
  return (
    <State data={data} failed={failed} onRetry={reload}>
      {data && <Form title={[data.traces[0]?.type || data.name, data.where].filter(Boolean).join(", ").slice(0, 250)} body={errorBody(data, here(path))} origin={{ error }} back={{ href: path, label: text({ en: "Back to the error", de: "Zurück zum Fehler" }) }} />}
    </State>
  )
}

/** Place and trace of an error. The message itself may name a person, so it is left out. */
const errorBody = (error: ErrorDetail, address: string) => {
  const trace = error.traces[0]
  const frames = (trace?.frames.filter((frame) => frame.own).slice(0, 8) ?? []).map((frame) => `${frame.file}${frame.line === null ? "" : `:${frame.line}`} ${frame.call ?? ""}`.trim())
  return [error.where && `\`${error.where}\``, `${error.times}x, ${error.first.slice(0, 10)} - ${error.last.slice(0, 10)}`, frames.length ? `\`\`\`\n${trace.type}\n${frames.join("\n")}\n\`\`\`` : "", address].filter(Boolean).join("\n\n")
}

function Form({ title: firstTitle, body: firstBody, origin = {}, back }: { title: string; body: string; origin?: Origin; back: { href: string; label: string } }) {
  const text = useText()
  const router = useRouter()
  const { run, busy } = useTeamAction()
  const { data } = useTeamData<{ labels: Array<{ name: string; color: string }>; missing: string[] }>("/api/team/github")
  const [title, setTitle] = useState(firstTitle)
  const [body, setBody] = useState(firstBody)
  const [labels, setLabels] = useState<string[]>([])
  const ready = data?.missing.length === 0
  const send = async () => {
    const issue = await run<{ number: number }>("/api/team/github", "POST", { title, text: body, labels, ...origin }, text({ en: "The task is on GitHub", de: "Die Aufgabe steht auf GitHub" }))
    if (issue) router.push(`/control-panel/admin/github/${issue.number}`)
  }
  return (
    <>
      <BackLink href={back.href}>{back.label}</BackLink>
      <ViewHeader title={text({ en: "New task", de: "Neue Aufgabe" })} intro={text({ en: "It appears on GitHub, where everybody with access to the repository reads it. No names or addresses of customers, please.", de: "Sie steht dann auf GitHub, wo sie jeder mit Zugang zum Repository liest. Bitte keine Namen oder Adressen von Kunden." })} />
      {data && !ready && <p className="mb-6 text-amber-300">{text({ en: "GitHub is not connected yet, so nothing can be sent.", de: "GitHub ist noch nicht verbunden, deshalb lässt sich nichts abschicken." })}</p>}
      <form
        className="grid max-w-3xl gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        <Labelled label={text({ en: "In one sentence", de: "In einem Satz" })}><input required maxLength={250} value={title} onChange={(event) => setTitle(event.target.value)} className="field" /></Labelled>
        <Labelled label={text({ en: "Details", de: "Einzelheiten" })}><textarea rows={12} maxLength={60_000} value={body} onChange={(event) => setBody(event.target.value)} className="field resize-y" /></Labelled>
        {Boolean(data?.labels.length) && (
          <fieldset>
            <legend className="font-medium">Labels</legend>
            <div className="mt-1.5 flex flex-wrap gap-x-6">
              {data?.labels.map((label) => (
                <label key={label.name} className="flex min-h-9 cursor-pointer items-center gap-2.5 hover:text-primary">
                  <input type="checkbox" checked={labels.includes(label.name)} onChange={(event) => setLabels(event.target.checked ? [...labels, label.name] : labels.filter((name) => name !== label.name))} className="size-4 accent-primary" />
                  <LabelDot {...label} />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <button type="submit" disabled={busy || !ready || !title.trim()} className="btn btn-flow justify-self-start disabled:opacity-50">{text({ en: "Create the task", de: "Aufgabe anlegen" })}</button>
      </form>
    </>
  )
}
