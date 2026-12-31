"use client"

import { useState, type ReactNode } from "react"
import { HOUR_ORDER, type Hours } from "./stats-math"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** The numbers behind a chart, for reading and for screen readers. */
function Numbers({ head, rows }: { head: [string, string]; rows: Array<[string, string | number]> }) {
  const text = useText()
  return (
    <details className="mt-3 text-foreground/70">
      <summary className="w-fit cursor-pointer py-1 underline-offset-4 hover:text-foreground hover:underline">{text({ en: "Show as a table", de: "Als Tabelle zeigen" })}</summary>
      <div className="mt-2 max-h-72 max-w-md overflow-y-auto">
        <table className="w-full text-left tabular-nums">
          <thead>
            <tr>{head.map((name) => <th key={name} scope="col" className="sticky top-0 bg-background py-1.5 pr-4 font-semibold">{name}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(([name, value]) => (
              <tr key={name} className="border-t border-border/60">
                <th scope="row" className="py-1.5 pr-4 font-normal">{name}</th>
                <td className="py-1.5">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

/** Compares things by the length of a bar. The names stand above their bars, so long titles fit. */
export function BarList({ rows }: { rows: Array<{ key: string; name: ReactNode; picture?: ReactNode; value: number; label: string; quiet?: boolean }> }) {
  const most = Math.max(1, ...rows.map((row) => row.value))
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center gap-3.5">
          {row.picture}
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 truncate">{row.name}</span>
              <span className="shrink-0 tabular-nums text-foreground/75">{row.label}</span>
            </span>
            <span className="mt-1.5 block h-2">
              <span className={cn("bar-grow block h-full rounded-r", row.quiet ? "bg-foreground/35" : "bg-primary")} style={{ width: `${Math.max(1, (row.value / most) * 100)}%` }} />
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** One hue on the dark ground: the brighter, the more songs. */
const HEAT = ["#3a2412", "#6e3c12", "#a85a14", "#e07a1a", "#ffb066"]
const shade = (songs: number, most: number) => (songs ? HEAT[Math.min(HEAT.length - 1, Math.floor((songs / most) * HEAT.length))] : undefined)

/** Songs per weekday and hour. A row is an evening, so it goes on after midnight. */
export function Heat({ hours, days, longDays }: { hours: Hours; days: string[]; longDays: string[] }) {
  const text = useText()
  const [at, setAt] = useState<[number, number] | null>(null)
  const most = Math.max(1, ...hours.flat())
  const songs = (count: number) => text({ en: count === 1 ? "1 song" : `${count} songs`, de: count === 1 ? "1 Lied" : `${count} Lieder` })
  const slot = (day: number, hour: number) => text({ en: `${longDays[day]}, ${hour}:00 to ${(hour + 1) % 24}:00`, de: `${longDays[day]}, ${hour} bis ${(hour + 1) % 24} Uhr` })
  return (
    <div>
      <div className="mb-3 flex min-h-7 flex-wrap items-center justify-between gap-x-6 gap-y-1.5">
        <p className="text-foreground/70">
          {at ? <><strong className="font-semibold text-foreground">{songs(hours[at[0]][at[1]])}</strong> {slot(...at)}</> : text({ en: "Point at or tap a field to see the number.", de: "Zeig oder tippe auf ein Feld, dann steht hier die Zahl." })}
        </p>
        <p className="flex items-center gap-1 text-sm text-foreground/65">
          <span className="mr-1">{text({ en: "few", de: "wenige" })}</span>
          {HEAT.map((colour) => <span key={colour} aria-hidden className="size-3.5 rounded-[3px]" style={{ background: colour }} />)}
          <span className="ml-1">{text({ en: "many", de: "viele" })}</span>
        </p>
      </div>
      <div aria-hidden className="grid grid-cols-[28px_repeat(24,minmax(0,1fr))] gap-px sm:grid-cols-[40px_repeat(24,minmax(0,1fr))] sm:gap-0.5" onPointerLeave={() => setAt(null)}>
        {hours.map((row, day) => (
          <div key={day} className="contents">
            <span className="self-center text-sm text-foreground/70">{days[day]}</span>
            {HOUR_ORDER.map((hour) => (
              <span
                key={hour}
                onPointerEnter={() => setAt([day, hour])}
                onPointerDown={() => setAt([day, hour])}
                className={cn("h-8 rounded-[3px] bg-foreground/5 sm:h-9", at?.[0] === day && at[1] === hour && "outline-2 outline-foreground")}
                style={{ background: shade(row[hour], most) }}
              />
            ))}
          </div>
        ))}
        <span />
        {HOUR_ORDER.map((hour) => (
          <span key={hour} className="overflow-visible whitespace-nowrap pt-1 text-sm tabular-nums text-foreground/65">{hour % 6 === 0 ? `${hour}:00` : ""}</span>
        ))}
      </div>
      <Numbers head={[text({ en: "Time", de: "Zeit" }), text({ en: "Songs", de: "Lieder" })]} rows={hours.flatMap((row, day) => HOUR_ORDER.filter((hour) => row[hour]).map((hour): [string, number] => [slot(day, hour), row[hour]]))} />
    </div>
  )
}

/** A row of columns over time. */
export function Columns({ data, unit }: { data: Array<{ key: string; name: string; short: string; value: number }>; unit: string }) {
  const text = useText()
  const [at, setAt] = useState<number | null>(null)
  const most = Math.max(1, ...data.map((entry) => entry.value))
  const peak = data.findIndex((entry) => entry.value === most)
  const shown = at === null ? peak : at
  const step = Math.ceil(data.length / 7)
  return (
    <div>
      <p className="mb-3 min-h-7 text-foreground/70">
        {data[shown] && <><strong className="font-semibold text-foreground">{data[shown].value} {unit}</strong> {data[shown].name}{at === null && text({ en: ", the most", de: ", am meisten" })}</>}
      </p>
      <div aria-hidden className="flex h-44 items-stretch gap-0.5 border-b border-foreground/25 sm:gap-1" onPointerLeave={() => setAt(null)}>
        {data.map((entry, i) => (
          <span key={entry.key} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} className="flex min-w-0 flex-1 items-end justify-center">
            <span className={cn("w-full max-w-10 rounded-t", i === shown ? "bg-primary" : "bg-[#a8662a]")} style={{ height: entry.value ? `max(3px, ${(entry.value / most) * 100}%)` : 0 }} />
          </span>
        ))}
      </div>
      <div aria-hidden className="mt-1.5 flex gap-0.5 text-sm text-foreground/65 sm:gap-1">
        {data.map((entry, i) => (
          <span key={entry.key} className="flex min-w-0 flex-1 justify-center overflow-visible whitespace-nowrap last:justify-end">{(data.length - 1 - i) % step === 0 ? entry.short : ""}</span>
        ))}
      </div>
      <Numbers head={[text({ en: "Time", de: "Zeit" }), unit]} rows={data.map((entry) => [entry.name, entry.value])} />
    </div>
  )
}
