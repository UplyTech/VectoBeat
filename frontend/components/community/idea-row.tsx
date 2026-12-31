"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { IDEA_STATES, IDEA_WORDS, type Idea } from "@/lib/community/idea-words"
import { spoken } from "@/lib/community/starter-words"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { ReportButton } from "./report-button"
import { useCommunity } from "./use-community"

/** One idea: the votes as a large number to press, what it is about, and what became of it. */
export function IdeaRow({ idea, signedIn, staff }: { idea: Idea; signedIn: boolean; staff: boolean }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [votes, setVotes] = useState({ count: idea.votes, mine: idea.voted })
  const [failed, setFailed] = useState<string | null>(null)
  const [sure, setSure] = useState(false)
  const own = spoken(idea)
  const [title, body] = [text(own.title), text(own.body)]
  const over = idea.status === "done" || idea.status === "declined"

  const vote = async () => {
    const before = votes
    const on = !votes.mine
    setVotes({ count: votes.count + (on ? 1 : -1), mine: on })
    setFailed(null)
    try {
      const { votes: count } = await ask<{ votes: number }>("/api/community/ideas", { method: "PUT", data: { ideaId: idea.id, on } })
      setVotes({ count, mine: on })
    } catch (error) {
      setVotes(before)
      setFailed(problem(error))
    }
  }
  const run = async (work: () => Promise<unknown>) => {
    setFailed(null)
    try {
      await work()
      router.refresh()
    } catch (error) {
      setFailed(problem(error))
    }
  }
  const decide = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    void run(() => ask("/api/community/ideas", { method: "PATCH", data: { ...data, ideaId: idea.id } }))
  }

  const number = <span className="font-display text-3xl font-extrabold tabular-nums sm:text-4xl">{votes.count}</span>
  const words = votes.count === 1 ? text({ en: "vote", de: "Stimme" }) : text({ en: "votes", de: "Stimmen" })
  const box = "flex min-h-20 w-20 flex-col items-center justify-center rounded-xl sm:w-24"
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 border-b border-foreground/15 py-6 sm:gap-x-8">
      {over ? (
        <span className={cn(box, "text-foreground/65")}>{number}{words}</span>
      ) : signedIn ? (
        <button type="button" aria-pressed={votes.mine} onClick={() => void vote()} aria-label={text({ en: `Vote for “${title}”, ${votes.count} so far`, de: `Für „${title}“ stimmen, bisher ${votes.count}` })} className={cn(box, "border-2 transition-colors", votes.mine ? "border-primary bg-primary text-primary-foreground" : "border-foreground/25 hover:border-primary hover:text-primary")}>{number}{words}</button>
      ) : (
        <Link href="/login?next=/ideas" aria-label={text({ en: `Sign in to vote for “${title}”, ${votes.count} so far`, de: `Anmelden, um für „${title}“ zu stimmen, bisher ${votes.count}` })} className={cn(box, "border-2 border-foreground/25 transition-colors hover:border-primary hover:text-primary")}>{number}{words}</Link>
      )}
      <div className="min-w-0">
        <h3 className="break-words text-xl font-semibold sm:text-2xl">{title}</h3>
        <p className="mt-1.5 max-w-[68ch] whitespace-pre-line break-words text-lg text-foreground/80">{body}</p>
        {(idea.status !== "open" || idea.reason) && (
          <p className="mt-3 max-w-[68ch] text-lg"><strong className={cn("font-semibold", idea.status === "declined" ? "text-foreground" : "text-primary")}>{text(IDEA_WORDS[idea.status])}{idea.reason ? ": " : ""}</strong>{idea.reason}</p>
        )}
        {idea.waiting && <p className="mt-2 text-amber-300">{text({ en: "Waiting for a check, only you see it.", de: "Wartet auf Prüfung, nur du siehst sie." })}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-x-6 text-base text-foreground/60">
          {idea.author && <span className="inline-flex min-h-9 items-center">{text({ en: `from ${idea.author}`, de: `von ${idea.author}` })}</span>}
          {idea.mine && <button type="button" onBlur={() => setSure(false)} onClick={() => (sure ? void run(() => ask("/api/community/ideas", { method: "DELETE", data: { ideaId: idea.id } })) : setSure(true))} className="inline-flex min-h-9 items-center gap-1.5 hover:text-foreground"><Trash2 size={15} aria-hidden /> {sure ? text({ en: "Really delete?", de: "Wirklich löschen?" }) : text({ en: "Delete", de: "Löschen" })}</button>}
          {signedIn && !idea.mine && <ReportButton kind="idea" id={idea.id} />}
        </div>
        {staff && !idea.waiting && (
          <details className="mt-2">
            <summary className="w-fit cursor-pointer text-base text-foreground/70 hover:text-foreground">{text({ en: "Decide, only for the team", de: "Entscheiden, nur fürs Team" })}</summary>
            <form onSubmit={decide} className="mt-3 flex max-w-2xl flex-wrap gap-3">
              <select name="status" defaultValue={idea.status} aria-label={text({ en: "State", de: "Stand" })} className="field w-auto">
                {IDEA_STATES.map((state) => <option key={state} value={state}>{text(IDEA_WORDS[state])}</option>)}
              </select>
              <input name="reason" defaultValue={idea.reason ?? ""} maxLength={600} aria-label={text({ en: "Reason, everybody can read it", de: "Begründung, alle können sie lesen" })} placeholder={text({ en: "Reason, everybody can read it", de: "Begründung, alle können sie lesen" })} className="field min-w-0 flex-1 basis-64" />
              <button type="submit" className="btn btn-line">{text({ en: "Save", de: "Speichern" })}</button>
            </form>
          </details>
        )}
        {failed && <p role="alert" className="mt-2 text-amber-300">{failed}</p>}
      </div>
    </li>
  )
}
