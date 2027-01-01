"use client"

import { useState } from "react"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { AnswerBox } from "./answer-box"
import { Ago, BackLink, State, useTeamAction, useTeamData } from "./parts"
import { SOURCE_WORDS, STATUS_WORDS } from "./tickets"
import type { Loaded } from "./ticket/shared"
import { FileLink } from "./ticket/side"
import { Notes } from "./ticket/notes"
import { TicketSide } from "./ticket/ticket-side"

export { FileLink } from "./ticket/side"

export function TicketPage({ id, mayPeople, mayReport }: { id: string; mayPeople: boolean; mayReport: boolean }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<Loaded>(`/api/team/tickets/${id}`)
  return (
    <>
      <BackLink href="/control-panel/admin/tickets">{text({ en: "All tickets", de: "Alle Tickets" })}</BackLink>
      <State data={data} failed={failed} onRetry={reload}>
        {data && <Ticket data={data} reload={reload} mayPeople={mayPeople} mayReport={mayReport} />}
      </State>
    </>
  )
}

function Ticket({ data, reload, mayPeople, mayReport }: { data: Loaded; reload: () => Promise<void>; mayPeople: boolean; mayReport: boolean }) {
  const text = useText()
  const locale = useLocale()
  const { run, busy } = useTeamAction()
  const { ticket, customer } = data
  const path = `/api/team/tickets/${ticket.id}`
  const change = async (fields: Record<string, unknown>, done: string) => {
    if (await run(path, "PATCH", fields, done)) await reload()
  }
  const answer = async (words: string, status: string) => {
    const result = await run<{ delivered: boolean }>(path, "POST", { text: words, status })
    if (!result) return false
    setUnsent(!result.delivered)
    await reload()
    return true
  }
  const [unsent, setUnsent] = useState(false)
  const files = data.mails.flatMap((mail) => mail.files)
  return (
    <div className="grid items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <h1 className="break-words text-3xl font-extrabold">{ticket.subject || text({ en: "Without a subject", de: "Ohne Betreff" })}</h1>
        <p className="mt-2 text-foreground/65">
          {text(SOURCE_WORDS[ticket.source])}, <Ago at={ticket.createdAt} />, {text(STATUS_WORDS[ticket.status] ?? { en: ticket.status, de: ticket.status })}
        </p>
        <ol className="mt-7 space-y-6">
          {data.messages.map((message) => (
            <li key={message.id} className={cn("border-l-2 pl-4 sm:pl-5", message.team ? "border-secondary" : "border-primary")}>
              <p className="text-foreground/65">
                <span className="font-semibold text-foreground">{message.name || (message.team ? "VectoBeat" : ticket.name)}</span>
                {message.team && <span>, {text({ en: "Team", de: "Team" })}</span>}, <Ago at={message.at} />
              </p>
              <p className="mt-1.5 max-w-[72ch] whitespace-pre-wrap break-words">{message.body}</p>
              {message.files.map((file) => <FileLink key={file.index} href={`/api/team/files/${message.id}?n=${file.index}`} name={file.name} size={file.size} />)}
            </li>
          ))}
        </ol>
        <div className="mt-9 border-t border-border pt-7">
          {unsent && <p role="alert" className="mb-5 text-amber-300">{text({ en: "The answer is saved, but the mail did not go out. The customer sees it only in the support desk. Please check the mail server.", de: "Die Antwort ist gespeichert, aber die Mail ging nicht raus. Der Kunde sieht sie nur im Support-Bereich. Bitte prüf den Mailserver." })}</p>}
          <AnswerBox name={ticket.name} me={data.me.name} language={customer.language === "en" ? "en" : "de"} busy={busy} onSend={answer} />
        </div>
        <Notes data={data} busy={busy} onAdd={async (note) => Boolean(await run(path, "PATCH", { note })) && (await reload(), true)} />
      </div>

      <TicketSide {...{ ticket, busy, change, data, mayReport, reload, customer, mayPeople, files }} />
    </div>
  )
}
