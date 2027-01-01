"use client"

/** The week on a computer. */
import type { Dispatch, SetStateAction } from "react"
import { type Block, EVENING_HOURS, type Entry } from "../week"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { HOUR, type NightEvent } from "./shared"
import { WeekDay } from "./week-day"

export const WeekGrid = ({ days, now, long, earlier, setDraft, label, titled, open, night, events, evening, channelName }: {
  days: number[]
  now: { day: number; minutes: number }
  long: string[]
  earlier: { entry: Entry; day: number; start: number }[]
  setDraft: Dispatch<SetStateAction<Partial<Entry> | null>>
  label: (entry: Entry) => string
  titled: (name: string) => string
  open: (entry?: Partial<Entry>) => void
  night: number | null
  events: NightEvent[]
  evening: Block[]
  channelName: (id: string) => string
}) => {
  const text = useText()

  return (
    <div className="hidden rounded-xl border border-border bg-card lg:block">
      <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b border-border">
        <span />
        {days.map((day) => (
          <span key={day} className={cn("border-l border-border/60 px-3 py-2.5 font-semibold", day === now.day ? "text-primary" : "text-foreground/75")}>
            {long[day]}
          </span>
        ))}
      </div>
      {earlier.length > 0 && (
        <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b border-border">
          <span className="self-center px-1.5 text-center text-xs leading-tight text-foreground/60">{text({ en: "before 17:00", de: "vor 17 Uhr" })}</span>
          {days.map((day) => (
            <span key={day} className="grid min-w-0 content-start gap-1 border-l border-border/60 p-1.5">
              {earlier.filter((block) => block.day === day).map(({ entry }) => (
                <button key={entry.id} type="button" onClick={() => setDraft(entry)} aria-label={label(entry)} className={cn("flex min-w-0 items-baseline gap-1.5 rounded-md px-2 py-1.5 text-left text-sm", entry.enabled ? "bg-primary/20 hover:bg-primary/30" : "bg-foreground/6 text-foreground/60 hover:bg-foreground/10")}>
                  <span className="font-semibold tabular-nums">{entry.time}</span> <span className="truncate">{titled(entry.playlist)}</span>
                </button>
              ))}
            </span>
          ))}
        </div>
      )}
      <div className="relative grid grid-cols-[52px_repeat(7,minmax(0,1fr))]" style={{ height: EVENING_HOURS.length * HOUR }}>
        <div aria-hidden>
          {EVENING_HOURS.map((hour) => (
            <span key={hour} className="block px-2 pt-1 text-right text-sm tabular-nums text-foreground/60" style={{ height: HOUR }}>{hour}:00</span>
          ))}
        </div>
        {days.map((day) => (
          <WeekDay key={day} {...{ day, open, long, night, events, evening, setDraft, label, titled, channelName }} />
        ))}
      </div>
    </div>
  )
}
