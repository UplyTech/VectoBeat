"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { X } from "lucide-react"
import { Stars } from "@/components/site/stars"
import { ApiError } from "@/lib/api-client"
import type { Case } from "@/lib/community/moderation"
import type { Words } from "@/lib/i18n/translate"
import type { Review } from "@/lib/reviews"
import { useLocale, useText } from "@/lib/ui-language"
import { REPORT_WORDS } from "./report-words"
import { useCommunity } from "./use-community"

type Desk = { staff: boolean; cases: Case[]; words: string[]; reviews: Review[] }
const KINDS: Record<Case["kind"], Words> = {
  thread: { en: "Question", de: "Frage" },
  post: { en: "Answer", de: "Antwort" },
  idea: { en: "Idea", de: "Idee" },
  playlist: { en: "Playlist", de: "Playlist" },
  comment: { en: "Comment in the blog", de: "Kommentar im Blog" },
}

/** Yes, or no with a reason. The reason goes to whoever wrote the text. */
function Verdict({ yes, no, onYes, onNo }: { yes: string; no: string; onYes: () => Promise<void>; onNo: (reason: string) => Promise<void> }) {
  const text = useText()
  const { problem } = useCommunity()
  const [refusing, setRefusing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setFailed(null)
    try {
      await work()
    } catch (error) {
      setFailed(problem(error))
      setBusy(false)
    }
  }
  const refuse = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "")
    void run(() => onNo(reason))
  }
  return (
    <div className="mt-4">
      {refusing ? (
        <form onSubmit={refuse} className="grid max-w-xl gap-3">
          <label className="grid gap-1.5 font-medium">
            {text({ en: "Why? The person reads this sentence.", de: "Warum? Diesen Satz liest die Person." })}
            <input name="reason" required minLength={5} maxLength={300} autoFocus className="field" />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-60">{no}</button>
            <button type="button" onClick={() => setRefusing(false)} className="btn btn-line">{text({ en: "Back", de: "Zurück" })}</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy} onClick={() => void run(onYes)} className="btn btn-flow disabled:opacity-60">{yes}</button>
          <button type="button" disabled={busy} onClick={() => setRefusing(true)} className="btn btn-line disabled:opacity-60">{no}</button>
        </div>
      )}
      {failed && <p role="alert" className="mt-2 text-amber-300">{failed}</p>}
    </div>
  )
}

export function ModerationDesk() {
  const text = useText()
  const locale = useLocale()
  const { ask, problem } = useCommunity()
  const [desk, setDesk] = useState<Desk | "closed" | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setDesk(await ask<Desk>("/api/community/moderation"))
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) setDesk("closed")
      else setFailed(problem(error))
    }
  }, [ask, problem])
  useEffect(() => void load(), [load])

  const send = async (data: Record<string, unknown>) => {
    await ask("/api/community/moderation", { method: "POST", data })
    await load()
  }
  const change = (data: Record<string, unknown>) => {
    setFailed(null)
    void send(data).catch((error) => setFailed(problem(error)))
  }

  const title = <h1 className="text-4xl font-extrabold sm:text-6xl">{text({ en: "Waiting for a check", de: "Wartet auf Prüfung" })}</h1>
  if (desk === "closed") return <>{title}<p className="mt-5 text-lg text-foreground/75">{text({ en: "This page is for helpers and the team.", de: "Diese Seite ist für Helfer und das Team." })}</p></>
  if (!desk) return <>{title}<p role={failed ? "alert" : "status"} className="mt-5 text-lg text-foreground/75">{failed ?? text({ en: "One moment …", de: "Einen Moment …" })}</p></>

  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <>
      {title}
      {failed && <p role="alert" className="mt-5 text-amber-300">{failed}</p>}
      {desk.cases.length === 0 && <p className="mt-6 text-lg text-foreground/75">{text({ en: "Nothing is waiting. Go and listen to some music.", de: "Es wartet nichts. Geh ruhig Musik hören." })}</p>}
      <ol className="mt-8">
        {desk.cases.map((entry) => (
          <li key={`${entry.kind}${entry.id}`} className="border-t border-border py-7">
            <p className="text-foreground/65">{text(KINDS[entry.kind])}, {entry.author ?? text({ en: "without a name", de: "ohne Namen" })}, {day.format(new Date(entry.at))}</p>
            <h2 className="mt-1 break-words text-2xl font-extrabold">{entry.path && !entry.held ? <Link href={entry.path} className="hover:text-primary">{entry.title}</Link> : entry.title}</h2>
            <p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-line break-words text-lg text-foreground/85">{entry.text}</p>
            {entry.reports.length > 0 && (
              <ul className="mt-3 space-y-1 text-amber-300">
                {entry.reports.map((report, index) => <li key={index}>{text(REPORT_WORDS[report.reason] ?? REPORT_WORDS.other)}{report.note && `: ${report.note}`}</li>)}
              </ul>
            )}
            {entry.held && <p className="mt-3 text-foreground/65">{text({ en: "Nobody can see it at the moment.", de: "Im Moment kann es niemand sehen." })}</p>}
            <Verdict
              yes={entry.held ? text({ en: "Let it through", de: "Durchlassen" }) : text({ en: "It is fine", de: "Ist in Ordnung" })}
              no={text({ en: "Take it off", de: "Entfernen" })}
              onYes={() => send({ step: "settle", kind: entry.kind, id: entry.id })}
              onNo={(reason) => send({ step: "settle", kind: entry.kind, id: entry.id, remove: true, reason })}
            />
          </li>
        ))}
      </ol>

      {desk.staff && (
        <>
          <section className="mt-16">
            <h2 className="text-3xl font-extrabold">{text({ en: "New reviews", de: "Neue Bewertungen" })}</h2>
            {desk.reviews.length === 0 && <p className="mt-3 text-lg text-foreground/75">{text({ en: "None at the moment.", de: "Gerade keine." })}</p>}
            {desk.reviews.length > 0 && <p className="mt-3 max-w-[60ch] text-foreground/75">{text({ en: "Criticism is no reason to refuse one. Insults, advertising and texts about something else are.", de: "Kritik ist kein Grund zum Ablehnen. Beleidigungen, Werbung und Texte über etwas anderes schon." })}</p>}
            <ul className="mt-4">
              {desk.reviews.map((review) => (
                <li key={review.id} className="border-t border-border py-6">
                  <Stars value={review.rating} label={text({ en: `${review.rating} of 5 stars`, de: `${review.rating} von 5 Sternen` })} />
                  <p className="mt-2 text-lg">{review.message}</p>
                  <p className="mt-2 text-foreground/65">{review.name}{review.server && `, ${review.server}`}. {review.usesBot ? text({ en: "VectoBeat is on one of their servers.", de: "VectoBeat ist auf einem ihrer Server." }) : text({ en: "We found VectoBeat on none of their servers.", de: "Auf ihren Servern haben wir VectoBeat nicht gefunden." })}</p>
                  <Verdict yes={text({ en: "Publish", de: "Veröffentlichen" })} no={text({ en: "Refuse", de: "Ablehnen" })} onYes={() => send({ step: "review", id: review.id, publish: true })} onNo={(reason) => send({ step: "review", id: review.id, publish: false, reason })} />
                </li>
              ))}
            </ul>
          </section>
          <section className="mt-16 max-w-2xl">
            <h2 className="text-3xl font-extrabold">{text({ en: "Words that make us look", de: "Wörter, bei denen wir hinsehen" })}</h2>
            <p className="mt-3 text-foreground/75">{text({ en: "A text with one of them waits here first. Tricks like n1tro are recognised too.", de: "Ein Text mit einem davon wartet zuerst hier. Tricks wie n1tro werden auch erkannt." })}</p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {desk.words.map((word) => (
                <li key={word} className="inline-flex items-center rounded-lg border border-border pl-3">
                  {word}
                  <button type="button" onClick={() => change({ step: "word-remove", word })} aria-label={text({ en: `Remove ${word}`, de: `${word} entfernen` })} className="grid size-9 place-items-center text-foreground/60 hover:text-foreground"><X size={16} /></button>
                </li>
              ))}
            </ul>
            <form className="mt-5 flex flex-wrap gap-3" onSubmit={(event) => {
              event.preventDefault()
              change({ step: "word-add", word: String(new FormData(event.currentTarget).get("word") ?? "") })
              event.currentTarget.reset()
            }}>
              <input name="word" required minLength={3} maxLength={80} aria-label={text({ en: "New word", de: "Neues Wort" })} className="field min-w-0 flex-1 basis-52" />
              <button type="submit" className="btn btn-line">{text({ en: "Add", de: "Hinzufügen" })}</button>
            </form>
          </section>
          <section className="mt-16 max-w-2xl">
            <h2 className="text-3xl font-extrabold">{text({ en: "Helpers", de: "Helfer" })}</h2>
            <p className="mt-3 text-foreground/75">{text({ en: "Helpers mark best answers and check texts on this page. They cannot change words, reviews or ideas.", de: "Helfer markieren beste Antworten und prüfen Texte auf dieser Seite. Wörter, Bewertungen und Ideen können sie nicht ändern." })}</p>
            <form className="mt-5 flex flex-wrap gap-3" onSubmit={(event) => {
              event.preventDefault()
              const on = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") !== "off"
              change({ step: "helper", person: String(new FormData(event.currentTarget).get("person") ?? "").trim(), on })
              event.currentTarget.reset()
            }}>
              <input name="person" required pattern="\d{5,20}" inputMode="numeric" aria-label={text({ en: "Discord ID", de: "Discord-ID" })} placeholder={text({ en: "Discord ID", de: "Discord-ID" })} className="field min-w-0 flex-1 basis-52" />
              <button type="submit" value="on" className="btn btn-line">{text({ en: "Make a helper", de: "Zum Helfer machen" })}</button>
              <button type="submit" value="off" className="btn btn-quiet">{text({ en: "No longer", de: "Nicht mehr" })}</button>
            </form>
          </section>
        </>
      )}
    </>
  )
}
