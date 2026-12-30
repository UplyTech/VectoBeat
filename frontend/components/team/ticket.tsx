"use client"

import { useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { Download } from "lucide-react"
import type { AccessState } from "@/lib/support/access"
import type { BotState } from "@/lib/support/customer"
import type { TicketDetail } from "@/lib/team/tickets"
import { MEMBERSHIP_TIERS, normalizeTierId } from "@/lib/memberships"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { AnswerBox } from "./answer-box"
import { Ago, BackLink, fileSize, State, useTeamAction, useTeamData } from "./parts"
import { SOURCE_WORDS, STATUS_WORDS } from "./tickets"

type Loaded = TicketDetail & { access: { state: AccessState; until: string | null } | null; people: Array<{ id: string; name: string }>; me: { id: string; name: string } }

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

      <aside className="grid gap-8 md:grid-cols-2 xl:grid-cols-1">
        <Side title={text({ en: "This ticket", de: "Dieses Ticket" })}>
          <Field label={text({ en: "In charge", de: "Zuständig" })}>
            <select value={ticket.assignedTo ?? ""} disabled={busy} onChange={(event) => void change({ assign: event.target.value || null }, text({ en: "Saved", de: "Gespeichert" }))} className="field">
              <option value="">{text({ en: "Nobody yet", de: "Noch niemand" })}</option>
              {data.people.map((person) => <option key={person.id} value={person.id}>{person.id === data.me.id ? text({ en: `${person.name} (me)`, de: `${person.name} (ich)` }) : person.name}</option>)}
              {ticket.assignedTo && !data.people.some((person) => person.id === ticket.assignedTo) && <option value={ticket.assignedTo}>{ticket.assignedName ?? ticket.assignedTo}</option>}
            </select>
          </Field>
          <Field label={text({ en: "Status", de: "Stand" })}>
            <select value={ticket.status} disabled={busy} onChange={(event) => void change({ status: event.target.value }, text({ en: ticket.email ? "Saved, the customer gets a mail" : "Saved", de: ticket.email ? "Gespeichert, der Kunde bekommt eine Mail" : "Gespeichert" }))} className="field">
              {Object.entries(STATUS_WORDS).map(([value, words]) => <option key={value} value={value}>{text(words)}</option>)}
            </select>
          </Field>
          <Field label={text({ en: "How urgent", de: "Wie dringend" })}>
            <select value={ticket.priority} disabled={busy} onChange={(event) => void change({ priority: event.target.value }, text({ en: "Saved", de: "Gespeichert" }))} className="field">
              <option value="low">{text({ en: "Can wait", de: "Hat Zeit" })}</option>
              <option value="normal">{text({ en: "Normal", de: "Normal" })}</option>
              <option value="urgent">{text({ en: "Urgent", de: "Dringend" })}</option>
              {!["low", "normal", "urgent"].includes(ticket.priority) && <option value={ticket.priority}>{ticket.priority}</option>}
            </select>
          </Field>
          {data.issues.length > 0 && <p>{data.issues.map((issue) => <Link key={issue} href={`/control-panel/admin/github/${issue}`} className="mr-3 text-primary underline underline-offset-4">{text({ en: `Task #${issue}`, de: `Aufgabe #${issue}` })}</Link>)}</p>}
          {mayReport && <Link href={`/control-panel/admin/github/new?ticket=${ticket.id}`} className="btn btn-sm btn-line justify-self-start">{text({ en: "Make a task on GitHub", de: "Aufgabe auf GitHub anlegen" })}</Link>}
        </Side>

        {ticket.guild && (
          <Side title={text({ en: "Server", de: "Server" })}>
            <p className="break-words font-semibold">{ticket.guild.name}</p>
            {ticket.botState && <StateOfBot state={ticket.botState} at={ticket.createdAt} />}
            <Access id={ticket.id} access={data.access} reload={reload} />
          </Side>
        )}

        <Side title={text({ en: "Customer", de: "Kunde" })}>
          <p className="break-words">
            <span className="block font-semibold">{customer.name ?? ticket.name}</span>
            {ticket.email ? <a href={`mailto:${ticket.email}`} className="text-foreground/70 hover:text-primary">{ticket.email}</a> : <span className="text-foreground/70">{ticket.source === "discord" ? text({ en: "No mail address, the answer goes out as a message on Discord", de: "Keine Mail-Adresse, die Antwort kommt als Nachricht auf Discord an" }) : text({ en: "No mail address, the answer stands in the chat", de: "Keine Mail-Adresse, die Antwort steht im Chat" })}</span>}
            {ticket.company && <span className="block text-foreground/70">{ticket.company}</span>}
          </p>
          {customer.id ? (
            <>
              {!customer.sure && <p className="text-amber-300">{text({ en: "Found by the mail address only. Ask before you give out anything about the account.", de: "Nur über die Mail-Adresse gefunden. Frag nach, bevor du etwas über das Konto verrätst." })}</p>}
              {customer.lastSeen && <p className="text-foreground/70">{text({ en: "Last here ", de: "Zuletzt hier " })}<Ago at={customer.lastSeen} /></p>}
              {customer.plans.length === 0 ? (
                <p className="text-foreground/70">{text({ en: "No paid plan", de: "Kein bezahlter Plan" })}</p>
              ) : (
                <ul className="space-y-2">
                  {customer.plans.map((plan) => (
                    <li key={plan.id} className="break-words">
                      {plan.server}
                      <span className="block text-foreground/65">{MEMBERSHIP_TIERS[normalizeTierId(plan.tier)].name}{plan.status === "active" ? `, ${text({ en: "until", de: "bis" })} ${new Date(plan.until).toLocaleDateString(locale)}` : `, ${plan.status}`}</span>
                    </li>
                  ))}
                </ul>
              )}
              {mayPeople && <Link href={`/control-panel/admin/people/${customer.id}`} className="text-primary underline underline-offset-4">{text({ en: "Open the account", de: "Konto ansehen" })}</Link>}
            </>
          ) : (
            <p className="text-foreground/70">{text({ en: "No account with this address", de: "Kein Konto mit dieser Adresse" })}</p>
          )}
          {customer.others > 0 && <Link href={`/control-panel/admin/tickets?q=${encodeURIComponent(ticket.email || ticket.name)}`} className="text-foreground/70 underline underline-offset-4 hover:text-primary">{customer.others === 1 ? text({ en: "1 more ticket", de: "1 weiteres Ticket" }) : text({ en: `${customer.others} more tickets`, de: `${customer.others} weitere Tickets` })}</Link>}
        </Side>

        {(data.mails.length > 0 || files.length > 0) && (
          <Side title={text({ en: "Mails", de: "Mails" })}>
            <ul className="space-y-2">
              {data.mails.map((mail) => (
                <li key={mail.id}>
                  <Link href={`/control-panel/admin/mail/${mail.id}`} className="block hover:text-primary">{mail.out ? text({ en: "Sent", de: "Gesendet" }) : text({ en: "Received", de: "Bekommen" })} <Ago at={mail.at} className="text-foreground/65" /></Link>
                  {mail.files.map((file) => (file.refused ? null : <FileLink key={file.id} href={`/api/team/files/${file.id}`} name={file.name} size={file.size} />))}
                </li>
              ))}
            </ul>
          </Side>
        )}
      </aside>
    </div>
  )
}

/** How the bot was doing when the question was asked, sent along with consent. */
function StateOfBot({ state, at }: { state: BotState; at: string }) {
  const text = useText()
  const facts = !state.reachable
    ? [text({ en: "the bot did not answer", de: "der Bot hat nicht geantwortet" })]
    : !state.connected
      ? ["missing" in state ? text({ en: "the bot is not on this server", de: "der Bot ist nicht auf diesem Server" }) : text({ en: "in no voice channel", de: "in keinem Sprachkanal" })]
      : [
          "playing" in state && state.playing ? (state.paused ? text({ en: "paused", de: "pausiert" }) : text({ en: "music was playing", de: "Musik lief" })) : text({ en: "nothing was playing", de: "es lief nichts" }),
          "volume" in state && state.volume !== null && text({ en: `volume ${state.volume} %`, de: `Lautstärke ${state.volume} %` }),
          "listeners" in state && state.listeners !== null && text({ en: `${state.listeners} listening`, de: `${state.listeners} hörten zu` }),
          "queue" in state && state.queue !== null && text({ en: `${state.queue} in the queue`, de: `${state.queue} in der Warteschlange` }),
        ]
  return <p className="text-foreground/70">{facts.filter(Boolean).join(", ")} (<Ago at={at} />)</p>
}

function Access({ id, access, reload }: { id: string; access: Loaded["access"]; reload: () => Promise<void> }) {
  const text = useText()
  const { run, busy } = useTeamAction()
  const ask = async () => {
    if (await run(`/api/team/tickets/${id}/access`, "POST", {}, text({ en: "Asked. The owner decides in the Control Panel.", de: "Angefragt. Der Besitzer entscheidet im Control Panel." }))) await reload()
  }
  if (access?.state === "allowed") return <Link href={`/control-panel/admin/tickets/${id}/panel`} className="btn btn-sm btn-flow justify-self-start">{text({ en: "Look into the panel", de: "Ins Panel sehen" })}</Link>
  if (access?.state === "waiting") return <p className="text-foreground/70">{text({ en: "Asked for a look, no answer yet.", de: "Um Einblick gebeten, noch keine Antwort." })}</p>
  if (access?.state === "never") return <p className="text-foreground/70">{text({ en: "This server does not want us to look into its panel.", de: "Dieser Server möchte nicht, dass wir in sein Panel sehen." })}</p>
  return <button type="button" disabled={busy} onClick={() => void ask()} className="btn btn-sm btn-line justify-self-start disabled:opacity-50">{text({ en: "Ask for a look into the panel", de: "Um Einblick ins Panel bitten" })}</button>
}

export function FileLink({ href, name, size }: { href: string; name: string; size: number }) {
  const locale = useLocale()
  return (
    <a href={href} download className="mt-2 flex max-w-full items-center gap-2 text-primary hover:underline">
      <Download aria-hidden size={16} className="shrink-0" />
      <span className="truncate">{name}</span>
      <span className="shrink-0 text-foreground/60">{fileSize(size, locale)}</span>
    </a>
  )
}

const Side = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid content-start gap-4 border-t border-border pt-5">
    <h2 className="font-sans text-lg font-semibold tracking-normal">{title}</h2>
    {children}
  </section>
)
const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid gap-1.5">
    <span className="text-foreground/65">{label}</span>
    {children}
  </label>
)

function Notes({ data, busy, onAdd }: { data: Loaded; busy: boolean; onAdd: (_note: string) => Promise<boolean> }) {
  const text = useText()
  const [note, setNote] = useState("")
  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (await onAdd(note)) setNote("")
  }
  return (
    <section className="mt-10 border-t border-border pt-7">
      <h2 className="font-sans text-lg font-semibold tracking-normal">{text({ en: "Notes for the team", de: "Notizen fürs Team" })}</h2>
      <p className="mt-0.5 text-foreground/65">{text({ en: "Customers never see these.", de: "Kunden sehen sie nie." })}</p>
      <ul className="mt-4 space-y-4">
        {data.notes.map((entry) => (
          <li key={entry.id}>
            <p className="text-foreground/65">{entry.name}, <Ago at={entry.at} /></p>
            <p className="mt-0.5 max-w-[72ch] whitespace-pre-wrap break-words">{entry.body}</p>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-4 flex flex-wrap items-start gap-3">
        <textarea aria-label={text({ en: "New note", de: "Neue Notiz" })} value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={4000} className="field min-w-0 flex-1 basis-72 resize-y" />
        <button type="submit" disabled={busy || !note.trim()} className="btn btn-line disabled:opacity-50">{text({ en: "Save note", de: "Notiz speichern" })}</button>
      </form>
    </section>
  )
}
