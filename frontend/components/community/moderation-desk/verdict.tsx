"use client"

/** Decides about a report. */
import { useState, type FormEvent } from "react"
import type { Case } from "@/lib/community/moderation"
import type { Words } from "@/lib/i18n/translate"
import type { Review } from "@/lib/reviews"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "../use-community"

export type Desk = { staff: boolean; cases: Case[]; words: string[]; reviews: Review[] }

export const KINDS: Record<Case["kind"], Words> = {
  thread: { en: "Question", de: "Frage" },
  post: { en: "Answer", de: "Antwort" },
  idea: { en: "Idea", de: "Idee" },
  playlist: { en: "Playlist", de: "Playlist" },
  comment: { en: "Comment in the blog", de: "Kommentar im Blog" },
}

/** Yes, or no with a reason. The reason goes to whoever wrote the text. */
export function Verdict({ yes, no, onYes, onNo }: { yes: string; no: string; onYes: () => Promise<void>; onNo: (reason: string) => Promise<void> }) {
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
