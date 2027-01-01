"use client"

/** One mail and its answer. */
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { MailDetail } from "@/lib/team/mailbox"
import { useText } from "@/lib/ui-language"
import { AnswerBox } from "../answer-box"
import { Ago, useTeamAction } from "../parts"
import { FileLink } from "../ticket"

export function Mail({ mail, me, reload }: { mail: MailDetail; me: { name: string }; reload: () => Promise<void> }) {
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
