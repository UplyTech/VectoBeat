"use client"

/** Songs that wait for votes. */
import { Check, ThumbsUp } from "lucide-react"
import { useText } from "@/lib/ui-language"
import type { MemberState } from "./words"

export const MemberVotes = ({ state, more, vote, busy }: {
  state: MemberState
  more: (count: number) => string
  vote: (id?: string) => undefined
  busy: boolean
}) => {
  const text = useText()

  return (
    <>{state.votes.length > 0 && (
      <section className="mt-10">
        <h2 className="font-sans text-xl font-bold tracking-normal">{text({ en: "Open votes", de: "Offene Abstimmungen" })}</h2>
        <ul className="mt-3 border-t border-border">
          {state.votes.map((entry) => {
            const label = entry.label.replace(/[*`]/g, "")
            return (
              <li key={entry.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/70 py-3">
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block font-semibold">{label}</span>
                  <span className="text-foreground/65">{more(Math.max(1, entry.missing))}</span>
                </span>
                {state.mayVote && (
                  <button type="button" onClick={() => vote(entry.id)} disabled={busy || entry.voted || !state.listening} aria-label={text({ en: `Vote for ${label}`, de: `Für ${label} stimmen` })} className="btn btn-sm btn-line disabled:opacity-55">
                    {entry.voted ? <Check size={16} /> : <ThumbsUp size={16} />} {entry.voted ? text({ en: "Voted", de: "Abgestimmt" }) : text({ en: "I'm for it", de: "Dafür" })}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    )}</>
  )
}
