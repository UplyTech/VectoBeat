"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Empty } from "@/components/panel/ui"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import type { MailBox, MailDetail } from "@/lib/team/mailbox"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, BackLink, Choices, Pages, SearchField, SetupHint, State, useProblem, useTeamAction, useTeamData } from "./parts"
import { NAMES, type List } from "./mail/names"
import { Mail } from "./mail/one-mail"

export function MailList() {
  const text = useText()
  const ask = usePanelRequest()
  const problem = useProblem()
  const { run, busy: fetching } = useTeamAction()
  const [box, setBox] = useState<MailBox>("new")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const { data, failed, busy, reload } = useTeamData<List>("/api/team/mail", { box, q, page })
  const [away, setAway] = useState<string | null>(null)
  const ready = data ? data.missing.length === 0 : false
  const looked = useRef(false)
  // The mailbox is read once when the page opens; the list appears at once and grows if something came.
  useEffect(() => {
    if (!ready || looked.current) return
    looked.current = true
    void ask<{ added: number }>("/api/team/mail", { method: "POST" }).then((result) => (result.added ? reload() : undefined)).catch((error) => setAway(problem(error)))
  }, [ready, ask, reload, problem])
  const look = async () => {
    const result = await run<{ added: number }>("/api/team/mail", "POST", { force: true })
    if (!result) return
    setAway(null)
    await reload()
  }
  return (
    <>
      <AreaHeader area="mail" actions={ready && <button type="button" disabled={fetching} onClick={() => void look()} className="btn btn-line disabled:opacity-50">{fetching ? text({ en: "Looking …", de: "Wird nachgesehen …" }) : text({ en: "Look for new mail", de: "Neue Mails holen" })}</button>} />
      {data && <SetupHint names={data.missing.map((name) => ({ name, what: NAMES[name as keyof typeof NAMES] }))}>{text({ en: "Once the mailbox is connected, mails appear here and answers land in their ticket. Until then, answers only reach us through the support desk.", de: "Sobald das Postfach verbunden ist, stehen Mails hier und Antworten landen in ihrem Ticket. Bis dahin erreichen uns Antworten nur über den Support-Bereich." })}</SetupHint>}
      {away && <p role="alert" className="mb-5 text-amber-300">{away}</p>}
      <div className="mb-3 flex flex-wrap items-center gap-x-8 gap-y-3">
        <Choices
          label={text({ en: "Folder", de: "Ordner" })}
          value={box}
          onChange={(value) => { setBox(value); setPage(0) }}
          options={[{ value: "new", label: text({ en: "New", de: "Neu" }) }, { value: "done", label: text({ en: "Done", de: "Erledigt" }) }, { value: "sent", label: text({ en: "Sent", de: "Gesendet" }) }, { value: "spam", label: "Spam" }]}
        />
        <SearchField label={text({ en: "Sender, subject or words", de: "Absender, Betreff oder Wörter" })} value={q} onChange={(value) => { setQ(value); setPage(0) }} />
      </div>
      <State data={data} failed={failed} onRetry={reload}>
        {data?.mails.length === 0 && (ready || q || box !== "new") && <Empty title={q ? text({ en: "Nothing found", de: "Nichts gefunden" }) : text({ en: "No mail here", de: "Hier ist keine Mail" })} />}
        <ul aria-busy={busy}>
          {data?.mails.map((mail) => (
            <li key={mail.id} className="border-t border-border/70">
              <Link href={`/control-panel/admin/mail/${mail.id}`} className="group grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <span className="min-w-0">
                  <span className="block truncate text-lg font-semibold group-hover:text-primary">{mail.subject || text({ en: "Without a subject", de: "Ohne Betreff" })}</span>
                  <span className="mt-0.5 block truncate text-foreground/65">{mail.direction === "out" ? text({ en: `to ${mail.toAddress}`, de: `an ${mail.toAddress}` }) : (mail.fromName ?? mail.fromAddress)}: {mail.start}</span>
                </span>
                <span className="text-foreground/60 sm:text-right">
                  <Ago at={mail.receivedAt} />
                  {(mail.automatic || mail.ticketId) && <span className="ml-3 sm:ml-0 sm:block">{mail.automatic ? text({ en: "sent automatically", de: "automatisch verschickt" }) : text({ en: "in a ticket", de: "in einem Ticket" })}</span>}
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

export function MailPage({ id }: { id: string }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<{ mail: MailDetail; me: { name: string } }>(`/api/team/mail/${id}`)
  return (
    <>
      <BackLink href="/control-panel/admin/mail">{text({ en: "All mails", de: "Alle Mails" })}</BackLink>
      <State data={data} failed={failed} onRetry={reload}>{data && <Mail {...data} reload={reload} />}</State>
    </>
  )
}
