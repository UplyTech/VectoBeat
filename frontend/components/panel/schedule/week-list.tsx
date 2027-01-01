"use client"

/** The week on a phone. */
import type { Dispatch, SetStateAction } from "react"
import { BellRing } from "lucide-react"
import { Empty } from "../ui"
import { type Block, timeOf, type Entry } from "../week"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import type { NightEvent } from "./shared"

export const WeekList = ({ entries, events, days, now, earlier, evening, long, setDraft, label, titled, channelName }: {
  entries: Entry[]
  events: NightEvent[]
  days: number[]
  now: { day: number; minutes: number }
  earlier: { entry: Entry; day: number; start: number }[]
  evening: Block[]
  long: string[]
  setDraft: Dispatch<SetStateAction<Partial<Entry> | null>>
  label: (entry: Entry) => string
  titled: (name: string) => string
  channelName: (id: string) => string
}) => {
  const text = useText()

  return (
    <div className="lg:hidden">
      {entries.length === 0 && events.length === 0 && (
        <Empty title={text({ en: "Nothing planned", de: "Nichts geplant" })}>{text({ en: "Your first entry could be the next evening you meet anyway.", de: "Dein erster Eintrag könnte der nächste Abend sein, an dem ihr euch sowieso trefft." })}</Empty>
      )}
      {days.map((offset) => {
        const day = (now.day + offset) % 7
        const list = [...earlier, ...evening].filter((block) => block.day === day).map(({ entry }) => entry)
        const visits = events.filter((event) => event.day === day)
        if (!list.length && !visits.length) return null
        return (
          <section key={day} className="mb-5">
            <h2 className="mb-1.5 font-sans text-lg font-semibold tracking-normal">{offset === 0 ? text({ en: "Today", de: "Heute" }) : offset === 1 ? text({ en: "Tomorrow", de: "Morgen" }) : long[day]}</h2>
            <ul className="border-t border-border">
              {list.map((entry) => (
                <li key={entry.id}>
                  <button type="button" onClick={() => setDraft(entry)} aria-label={label(entry)} className={cn("flex w-full items-center gap-4 border-b border-border/70 py-3 text-left", !entry.enabled && "text-foreground/60")}>
                    <span className={cn("w-20 shrink-0 font-display text-2xl font-extrabold tabular-nums", entry.enabled && "text-primary")}>{entry.time}</span>{" "}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-lg font-semibold">{titled(entry.playlist)}</span>{" "}
                      <span className="block truncate text-foreground/65">{entry.enabled ? channelName(entry.channelId) : text({ en: "paused", de: "pausiert" })}</span>
                    </span>
                    {entry.remind && <BellRing aria-hidden size={18} className="shrink-0 text-foreground/60" />}
                  </button>
                </li>
              ))}
              {visits.map((event) => (
                <li key={event.id} className="flex items-center gap-4 border-b border-border/70 py-3">
                  <span className="w-20 shrink-0 font-display text-2xl font-extrabold tabular-nums text-[#c9a7ff]">{timeOf(event.minutes)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-semibold">{event.name}</span>
                    <span className="block text-foreground/65">{text({ en: "Event of your server", de: "Event eures Servers" })}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
