"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Empty } from "@/components/panel/ui"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import type { listMails, MailBox, MailDetail } from "@/lib/team/mailbox"
import { useText } from "@/lib/ui-language"
import { AnswerBox } from "./answer-box"
import { Ago, AreaHeader, BackLink, Choices, Pages, SearchField, SetupHint, State, useProblem, useTeamAction, useTeamData } from "./parts"
import { FileLink } from "./ticket"

type List = Awaited<ReturnType<typeof listMails>> & { missing: string[] }
const NAMES = {
  SUPPORT_IMAP_HOST: { en: "Address of the mail server for reading", de: "Adresse des Mailservers zum Lesen" },
  SUPPORT_IMAP_USER: { en: "User name of the support mailbox, usually the mail address", de: "Benutzername des Support-Postfachs, meist die Mail-Adresse" },
  SUPPORT_IMAP_PASSWORD: { en: "Password of the mailbox", de: "Passwort des Postfachs" },
}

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

function Mail({ mail, me, reload }: { mail: MailDetail; me: { name: string }; reload: () => Promise<void> }) {
  const text = useText()
  const router = useRouter()
  const { run, busy } = useTeamAction()
  const path = `/api/team/mail/${mail.id}`
  const step = async (name: string, done: string) => {
    const result = await run<{ ticketId?: string }>(path, "PATCH", { step: name }, done)
    if (result?.ticketId) router.push(`/control-panel/admin/tickets/${result.ticketId}`)
    else if (result) await reload()
  }
  const answer = async (words: string, status: string) => {
    const result = await run<{ ticketId: string; delivered: boolean }>(path, "POST", { text: words, status }, text({ en: "Answered. From now on this is a ticket.", de: "Beantwortet. Ab jetzt ist das ein Ticket." }))
    if (result) router.push(`/control-panel/admin/tickets/${result.ticketId}`)
    return Boolean(result)
  }
  const sender = mail.fromName ?? mail.fromAddress
  const refused = mail.files.filter((file) => file.refused)
  return (
    <article className="max-w-[52rem]">
      <h1 className="break-words text-3xl font-extrabold">{mail.subject || text({ en: "Without a subject", de: "Ohne Betreff" })}</h1>
      <p className="mt-2 break-words text-foreground/65">
        <span className="font-semibold text-foreground">{sender}</span> {mail.fromName && mail.fromAddress}, <Ago at={mail.at} />
      </p>
      {!mail.out && (
        <div className="mt-5 flex flex-wrap gap-3">
          {mail.ticketId ? (
            <Link href={`/control-panel/admin/tickets/${mail.ticketId}`} className="btn btn-line">{text({ en: "Open its ticket", de: "Zum Ticket" })}</Link>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => void step("ticket", text({ en: "This is a ticket now", de: "Das ist jetzt ein Ticket" }))} className="btn btn-line">{text({ en: "Make it a ticket", de: "Ticket daraus machen" })}</button>
              {mail.status === "new" ? (
                <>
                  <button type="button" disabled={busy} onClick={() => void step("done", text({ en: "Put under Done", de: "Liegt jetzt unter Erledigt" }))} className="btn btn-line">{text({ en: "Done, no answer needed", de: "Erledigt, braucht keine Antwort" })}</button>
                  <button type="button" disabled={busy} onClick={() => void step("spam", text({ en: "Put under Spam. It is deleted after 30 days.", de: "Liegt jetzt unter Spam. Nach 30 Tagen wird sie gelöscht." }))} className="btn btn-quiet">Spam</button>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={() => void step("new", text({ en: "Back under New", de: "Liegt wieder unter Neu" }))} className="btn btn-line">{text({ en: "Put back under New", de: "Zurück zu Neu" })}</button>
              )}
            </>
          )}
        </div>
      )}
      {mail.belongsTo && (
        <p className="mt-5 text-amber-300">
          {text({ en: "This answers a ticket, but it comes from another address. Compare the two before you answer: ", de: "Das antwortet auf ein Ticket, kommt aber von einer anderen Adresse. Vergleich beide, bevor du antwortest: " })}
          <Link href={`/control-panel/admin/tickets/${mail.belongsTo}`} className="underline underline-offset-4">{text({ en: "open the ticket", de: "Ticket ansehen" })}</Link>
        </p>
      )}
      <div className="mt-7 border-y border-border py-6">
        {mail.html ? (
          <div
            className="mail-body overflow-x-auto break-words"
            // Only words and links are left: cleanMailHtml in lib/team/mailbox.ts, tested in tests/team-mailbox.test.ts.
            dangerouslySetInnerHTML={{ __html: mail.html }}
          />
        ) : (
          <p className="whitespace-pre-wrap break-words">{mail.text || text({ en: "This mail has no text.", de: "Diese Mail hat keinen Text." })}</p>
        )}
        {mail.html && <p className="mt-5 text-foreground/60">{text({ en: "Pictures are left out, because they tell the sender that you have opened the mail.", de: "Bilder sind weggelassen, weil sie dem Absender verraten, dass du die Mail geöffnet hast." })}</p>}
      </div>
      {mail.files.length > 0 && (
        <div className="mt-5">
          {mail.files.filter((file) => !file.refused).map((file) => <FileLink key={file.id} href={`/api/team/files/${file.id}`} name={file.name} size={file.size} />)}
          {refused.length > 0 && <p className="mt-2 break-words text-foreground/65">{text({ en: "Not kept, because the type can be dangerous or the file is larger than 10 MB: ", de: "Nicht aufgehoben, weil der Dateityp gefährlich sein kann oder die Datei größer als 10 MB ist: " })}{refused.map((file) => file.name).join(", ")}</p>}
        </div>
      )}
      {!mail.out && !mail.ticketId && !mail.automatic && (
        <div className="mt-9">
          <AnswerBox name={sender} me={me.name} language="de" busy={busy} onSend={answer} />
        </div>
      )}
    </article>
  )
}
