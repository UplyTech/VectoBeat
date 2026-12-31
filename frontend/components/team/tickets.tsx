"use client"

import { useState } from "react"
import Link from "next/link"
import { Empty } from "@/components/panel/ui"
import type { Words } from "@/lib/i18n/translate"
import type { TicketRow, TicketSource } from "@/lib/team/tickets"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Choices, Pages, SearchField, State, useTeamData } from "./parts"

export const SOURCE_WORDS: Record<TicketSource, Words> = {
  desk: { en: "Support desk", de: "Support-Bereich" },
  form: { en: "Contact form", de: "Kontaktformular" },
  mail: { en: "Mail", de: "E-Mail" },
  discord: { en: "Discord", de: "Discord" },
  chat: { en: "Chat in the panel", de: "Chat im Panel" },
}
export const STATUS_WORDS: Record<string, Words> = {
  open: { en: "Open", de: "Offen" },
  waiting: { en: "To be decided", de: "Zu entscheiden" },
  accepted: { en: "Accepted", de: "Angenommen" },
  declined: { en: "Declined", de: "Abgelehnt" },
  resolved: { en: "Solved", de: "Gelöst" },
  closed: { en: "Closed", de: "Geschlossen" },
  archived: { en: "Archived", de: "Archiviert" },
}
type List = { tickets: TicketRow[]; total: number; page: number; pages: number }

export function TicketList({ search = "" }: { search?: string }) {
  const text = useText()
  const [status, setStatus] = useState<"open" | "done" | "all">(search ? "all" : "open")
  const [who, setWho] = useState<"all" | "me" | "nobody">("all")
  const [q, setQ] = useState(search)
  const [page, setPage] = useState(0)
  const { data, failed, busy, reload } = useTeamData<List>("/api/team/tickets", { status, who, q, page })
  const from = <V,>(set: (_value: V) => void) => (value: V) => {
    set(value)
    setPage(0)
  }
  return (
    <>
      <AreaHeader area="tickets" />
      <div className="mb-3 flex flex-wrap items-center gap-x-8 gap-y-3">
        <Choices label={text({ en: "Status", de: "Stand" })} value={status} onChange={from(setStatus)} options={[{ value: "open", label: text({ en: "Open", de: "Offen" }) }, { value: "done", label: text({ en: "Done", de: "Erledigt" }) }, { value: "all", label: text({ en: "All", de: "Alle" }) }]} />
        <label className="flex items-center gap-2.5">
          <span className="text-foreground/65">{text({ en: "In charge", de: "Zuständig" })}</span>
          <select value={who} onChange={(event) => from(setWho)(event.target.value as typeof who)} className="field w-auto">
            <option value="all">{text({ en: "Anybody", de: "Egal wer" })}</option>
            <option value="me">{text({ en: "Me", de: "Ich" })}</option>
            <option value="nobody">{text({ en: "Nobody yet", de: "Noch niemand" })}</option>
          </select>
        </label>
        <SearchField label={text({ en: "Name, address or words", de: "Name, Adresse oder Wörter" })} value={q} onChange={from(setQ)} />
      </div>
      <State data={data} failed={failed} onRetry={reload}>
        {data?.tickets.length === 0 && (
          <Empty title={q ? text({ en: "Nothing found", de: "Nichts gefunden" }) : text({ en: "No ticket here", de: "Hier ist kein Ticket" })} mood={q ? "search" : "sleep"}>
            {q ? text({ en: "Try another word or look under All.", de: "Versuch ein anderes Wort oder sieh unter Alle nach." }) : status === "open" ? text({ en: "Everybody has an answer.", de: "Alle haben eine Antwort." }) : undefined}
          </Empty>
        )}
        <ul aria-busy={busy} className={busy ? "opacity-60" : undefined}>
          {data?.tickets.map((ticket) => (
            <li key={ticket.id} className="border-t border-border/70">
              <Link href={`/control-panel/admin/tickets/${ticket.id}`} className="group grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <span className="min-w-0">
                  <span className="flex items-center gap-2.5">
                    {ticket.waiting && <span title={text({ en: "Waits for our answer", de: "Wartet auf unsere Antwort" })} className="size-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">{text({ en: "Waits for our answer", de: "Wartet auf unsere Antwort" })}</span></span>}
                    <span className="truncate text-lg font-semibold group-hover:text-primary">{ticket.subject || text({ en: "Without a subject", de: "Ohne Betreff" })}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-foreground/65">
                    {ticket.name}, {text(SOURCE_WORDS[ticket.source])}
                    {ticket.paid && <span className="text-foreground">, {text({ en: "paid plan", de: "Bezahlplan" })}</span>}
                    {ticket.priority === "urgent" && <strong className="font-semibold text-amber-300">, {text({ en: "urgent", de: "dringend" })}</strong>}
                  </span>
                </span>
                <span className="text-foreground/60 sm:text-right">
                  <Ago at={ticket.updatedAt} />
                  <span className="ml-3 sm:ml-0 sm:block">{status !== "open" ? text(STATUS_WORDS[ticket.status] ?? { en: ticket.status, de: ticket.status }) : (ticket.assignedName ?? text({ en: "nobody in charge", de: "niemand zuständig" }))}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {data && <Pages page={data.page} pages={data.pages} onChange={setPage} />}
      </State>
    </>
  )
}
