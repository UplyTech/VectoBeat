"use client"

import { useState, type ReactNode } from "react"
import { Segments } from "./sheet"
import { busiest, compare } from "./stats-math"
import { Empty, ViewHeader } from "./ui"
import { useBot } from "./use-bot"
import { spell, weekdays } from "./when"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import type { Period, Summary } from "./stats/answer"
import { StatsColumns } from "./stats/stats-columns"

export function StatsView({ guildId, children }: { guildId: string; children?: ReactNode }) {
  const text = useText()
  const locale = useLocale()
  const [period, setPeriod] = useState<Period>("month")
  const { value: stats, loading, error, reload } = useBot<Summary>(guildId, "stats", { data: { period } })
  const long = weekdays(locale, "long")
  const songs = (count: number) => text({ en: count === 1 ? "1 song" : `${count} songs`, de: count === 1 ? "1 Lied" : `${count} Lieder` })
  const periods: Array<{ value: Period; name: string }> = [
    { value: "week", name: text({ en: "Week", de: "Woche" }) },
    { value: "month", name: text({ en: "Month", de: "Monat" }) },
    { value: "year", name: text({ en: "Year", de: "Jahr" }) },
    { value: "all", name: text({ en: "All", de: "Alles" }) },
  ]
  const span: Record<Period, string> = {
    week: text({ en: "In the last 7 days", de: "In den letzten 7 Tagen" }),
    month: text({ en: "In the last 30 days", de: "In den letzten 30 Tagen" }),
    year: text({ en: "In the last 12 months", de: "In den letzten 12 Monaten" }),
    all: text({ en: "In all this time", de: "In der ganzen Zeit" }),
  }

  /** Dates of the bot are days or months without a time. */
  const day = (at: string, options: Intl.DateTimeFormatOptions) => new Date(`${at.length === 7 ? `${at}-01` : at}T12:00:00Z`).toLocaleDateString(locale, { ...options, timeZone: "UTC" })
  const since = stats && new Date(stats.since).toLocaleDateString(locale, { dateStyle: "long", timeZone: stats.timezone })

  const best = stats && busiest(stats.hours)
  const change = stats?.previous && compare(stats.songs, stats.previous.songs)
  const first = stats?.top[0]
  const shared = first && stats.top[1]?.plays === first.plays
  const before: Record<Period, string> = {
    week: text({ en: "the week before", de: "in der Woche davor" }),
    month: text({ en: "the 30 days before", de: "in den 30 Tagen davor" }),
    year: text({ en: "the year before", de: "im Jahr davor" }),
    all: "",
  }
  const trend = change
    ? {
        more: text({ en: `You listen more than ${before[period]}`, de: `Ihr hört mehr als ${before[period]}` }),
        same: text({ en: `You listen about as much as ${before[period]}`, de: `Ihr hört etwa so viel wie ${before[period]}` }),
        less: text({ en: `You listen less than ${before[period]}`, de: `Ihr hört weniger als ${before[period]}` }),
      }[change.kind]
    : period === "all" && stats
      ? text({ en: `This is how it has gone since ${day(stats.series[0].at, { month: "long", year: "numeric" })}`, de: `So ging es seit ${day(stats.series[0].at, { month: "long", year: "numeric" })}` })
      : text({ en: "This is how much music there was", de: "So viel Musik lief" })
  const people = stats?.people ?? []

  return (
    <>
      <ViewHeader
        title={text({ en: "Statistics", de: "Statistik" })}
        intro={stats ? text({ en: `Counted since ${since}. Nobody is named without having agreed.`, de: `Gezählt wird seit dem ${since}. Niemand steht hier mit Namen, ohne zugestimmt zu haben.` }) : text({ en: "What your server listens to.", de: "Was dein Server hört." })}
        actions={<Segments label={text({ en: "Period", de: "Zeitraum" })} options={periods} value={period} onPick={setPeriod} />}
      />
      {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
      {stats && stats.songs === 0 ? (
        <Empty title={text({ en: "It was quiet in this time", de: "In dieser Zeit war es still" })}>{text({ en: "Choose a longer period, or play the next song.", de: "Wähle einen längeren Zeitraum oder spiel das nächste Lied." })}</Empty>
      ) : (
        stats && best && (
          <div className={cn("transition-opacity", loading && "opacity-60")}>
            <p className="mb-8 max-w-[60ch] text-xl leading-relaxed text-foreground/85">
              {text({ en: `${span[period]} ${songs(stats.songs)} played, together ${spell(stats.ms, locale)} of music.`, de: `${span[period]} liefen ${songs(stats.songs)}, zusammen ${spell(stats.ms, locale)} Musik.` })}
            </p>
            <StatsColumns {...{ first, shared, stats, songs, long, best, trend, before, period, day, people, reload }} />
          </div>
        )
      )}
      {!stats && loading && <div className="h-[480px] rounded-xl border border-border bg-card" role="status" aria-label={text({ en: "Loading", de: "Wird geladen" })} />}
      {children && <div className="mt-10">{children}</div>}
    </>
  )
}
