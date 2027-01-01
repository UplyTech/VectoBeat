"use client"

/** The last evenings. */
import type { Evening } from "../evenings"
import { useLocale, useText } from "@/lib/ui-language"

export const EVENINGS = 5

/** When each evening began and ended, on one common line from the earliest to the latest hour. */
export function LastEvenings({ evenings, loading, onOpen }: { evenings: Evening[]; loading: boolean; onOpen: () => void }) {
  const text = useText()
  const locale = useLocale()
  if (!loading && !evenings.length) return null
  const start = Math.floor(Math.min(...evenings.map((evening) => evening.from)))
  const end = Math.ceil(Math.max(...evenings.map((evening) => evening.to)))
  const share = (hour: number) => ((hour - start) / Math.max(1, end - start)) * 100
  const at = (day: Date, hour: number) => new Date(day.getTime() + hour * 3_600_000).toLocaleTimeString(locale, { timeStyle: "short" })
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-sans text-lg font-semibold tracking-normal">{text({ en: "The last evenings", de: "Die letzten Abende" })}</h2>
        <button type="button" onClick={onOpen} className="min-h-6 font-medium text-primary hover:underline">{text({ en: "Whole history", de: "Ganzer Verlauf" })}</button>
      </div>
      {loading ? (
        <div aria-hidden className="mt-4 space-y-5">{[1, 2, 3].map((row) => <span key={row} className="block h-10 rounded-lg bg-foreground/8" />)}</div>
      ) : (
        <ol className="mt-3">
          {evenings.map((evening) => (
            <li key={evening.day.getTime()} className="py-3">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-semibold">{evening.day.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}</span>
                <span className="text-sm tabular-nums text-foreground/65">{text({ en: `${at(evening.day, evening.from)} to ${at(evening.day, evening.to)}`, de: `${at(evening.day, evening.from)} bis ${at(evening.day, evening.to)}` })}</span>
              </p>
              <span aria-hidden className="relative mt-2 block h-2 rounded-full bg-foreground/8">
                <span className="absolute inset-y-0 min-w-2 rounded-full bg-primary" style={{ left: `${share(evening.from)}%`, width: `${share(evening.to) - share(evening.from)}%` }} />
              </span>
              <p className="mt-2 text-base text-foreground/65">
                {evening.songs === 1 ? text({ en: "1 song", de: "1 Lied" }) : text({ en: `${evening.songs} songs`, de: `${evening.songs} Lieder` })}
                {evening.most && text({ en: `, most of them from ${evening.most}`, de: `, die meisten von ${evening.most}` })}
                {text({ en: `. It began with “${evening.first.title}”.`, de: `. Los ging es mit „${evening.first.title}“.` })}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
