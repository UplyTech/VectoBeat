"use client"

/** What the bot counted. */
import { useId, type ReactNode } from "react"
import type { Hours } from "../stats-math"
import { cn } from "@/lib/utils"

export type Period = "week" | "month" | "year" | "all"

export type Summary = {
  period: Period
  since: string
  timezone: string
  songs: number
  ms: number
  top: Array<{ title: string; author: string; plays: number; artworkUrl: string | null }>
  artists: Array<{ name: string; plays: number }>
  hours: Hours
  series: Array<{ at: string; songs: number; ms: number }>
  previous: { songs: number; ms: number } | null
  people: Array<{ id: string; name: string; avatar: string | null; songs: number }>
  autoplay: number
  someone: number
}

/** One question and its answer. The answer is the heading. */
export function Answer({ title, note, className, children }: { title: string; note?: ReactNode; className?: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn("min-w-0 border-t border-border pt-7", className)}>
      <h2 id={id} className="max-w-[34ch] text-2xl font-extrabold leading-tight">{title}</h2>
      {note && <p className="mt-1.5 max-w-[65ch] text-foreground/70">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}
