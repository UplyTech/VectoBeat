"use client"

/** Everything about the ticket at the side. */
import Link from "next/link"
import { MEMBERSHIP_TIERS, normalizeTierId } from "@/lib/memberships"
import { useLocale, useText } from "@/lib/ui-language"
import { Ago } from "../parts"
import { STATUS_WORDS } from "../tickets"
import type { Loaded } from "./shared"
import { Side, Field, FileLink } from "./side"
import { StateOfBot, Access } from "./bot-state"

export const TicketSide = ({ ticket, busy, change, data, mayReport, reload, customer, mayPeople, files }: {
  ticket: Loaded["ticket"]
  busy: boolean
  change: (fields: Record<string, unknown>, done: string) => Promise<void>
  data: Loaded
  mayReport: boolean
  reload: () => Promise<void>
  customer: Loaded["customer"]
  mayPeople: boolean
  files: { id: string; name: string; size: number; refused: string | null }[]
}) => {
  const text = useText()
  const locale = useLocale()

  return (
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
  )
}
