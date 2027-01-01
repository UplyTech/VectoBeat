"use client"

/** One day of the week. */
import type { Dispatch, SetStateAction } from "react"
import { AlertTriangle, BellRing, PartyPopper, Plus } from "lucide-react"
import { type Block, EVENING_FROM, EVENING_HOURS, timeOf, type Entry } from "../week"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { HOUR, type NightEvent } from "./shared"

const top = (minutes: number) => ((minutes - EVENING_FROM) / 60) * HOUR

export const WeekDay = ({ day, open, long, night, events, evening, setDraft, label, titled, channelName }: {
  day: number
  open: (entry?: Partial<Entry>) => void
  long: string[]
  night: number | null
  events: NightEvent[]
  evening: Block[]
  setDraft: Dispatch<SetStateAction<Partial<Entry> | null>>
  label: (entry: Entry) => string
  titled: (name: string) => string
  channelName: (id: string) => string
}) => {
  const text = useText()

  return (
    <div className="relative border-l border-border/60">
      {EVENING_HOURS.map((hour) => (
        <button key={hour} type="button" tabIndex={-1} onClick={() => open({ days: [day], time: `${hour}:00` })} aria-label={text({ en: `New entry on ${long[day]} at ${hour}:00`, de: `Neuer Eintrag am ${long[day]} um ${hour} Uhr` })} className="group flex w-full items-center justify-center border-t border-border/40 text-primary first:border-t-0 hover:bg-foreground/5" style={{ height: HOUR }}>
          <Plus size={18} className="opacity-0 group-hover:opacity-100" />
        </button>
      ))}
      {night !== null && night > EVENING_FROM && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#8f5bff]/12" style={{ top: top(night) }} />}
      {events.filter((event) => event.day === day && event.minutes >= EVENING_FROM).map((event) => (
        <span key={event.id} className="absolute inset-x-1 z-10 flex min-h-11 flex-col rounded-md border border-[#a874ff] bg-[#241738] px-2 py-1 text-sm" style={{ top: Math.min(top(event.minutes), EVENING_HOURS.length * HOUR - 46) }}>
          <span className="flex items-center gap-1.5 font-semibold tabular-nums"><PartyPopper aria-hidden size={13} className="shrink-0 text-[#c9a7ff]" /> {timeOf(event.minutes)}</span>
          <span className="truncate">{event.name}</span>
        </span>
      ))}
      {evening.filter((block) => block.day === day).map(({ entry, from, to, lane, lanes }) => (
        <button
          key={entry.id}
          type="button"
          onClick={() => setDraft(entry)}
          aria-label={label(entry)}
          className={cn("absolute z-10 flex flex-col overflow-hidden rounded-md px-2 py-1 text-left text-sm leading-tight", entry.enabled ? "bg-primary text-primary-foreground hover:brightness-110" : "border border-foreground/25 bg-[#1f1b24] text-foreground/65 hover:text-foreground")}
          style={{ top: top(from) + 1, height: ((to - from) / 60) * HOUR - 2, left: `calc(${(lane / lanes) * 100}% + 3px)`, width: `calc(${100 / lanes}% - 6px)` }}
        >
          <span className="flex items-center gap-1.5 font-bold tabular-nums">
            {entry.time} {entry.problem ? <AlertTriangle aria-hidden size={14} /> : entry.remind && <BellRing aria-hidden size={13} />}
          </span>{" "}
          <span className="truncate font-semibold">{titled(entry.playlist)}</span>{" "}
          {to - from >= 60 && <span className="truncate">{entry.enabled ? channelName(entry.channelId) : text({ en: "paused", de: "pausiert" })}</span>}
        </button>
      ))}
    </div>
  )
}
