"use client"

import { useId, useState, type ReactNode } from "react"
import { BarList, Columns, Heat } from "./charts"
import { Cover } from "./cover"
import { MyStats } from "./my-stats"
import { Segments } from "./sheet"
import { busiest, compare, type Hours } from "./stats-math"
import { Empty, ViewHeader } from "./ui"
import { useBot } from "./use-bot"
import { spell, weekdays } from "./when"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Period = "week" | "month" | "year" | "all"
type Summary = {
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
function Answer({ title, note, className, children }: { title: string; note?: ReactNode; className?: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn("min-w-0 border-t border-border pt-7", className)}>
      <h2 id={id} className="max-w-[34ch] text-2xl font-extrabold leading-tight">{title}</h2>
      {note && <p className="mt-1.5 max-w-[65ch] text-foreground/70">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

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
            <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <Answer title={!first || first.plays < 2 || shared ? text({ en: "No song is ahead of the others yet", de: "Noch liegt kein Lied vorn" }) : text({ en: `You play “${first.title}” the most`, de: `Am häufigsten läuft „${first.title}“` })}>
                <BarList
                  rows={stats.top.map((song) => ({
                    key: `${song.title}-${song.author}`,
                    name: <><span className="font-semibold">{song.title}</span> <span className="text-foreground/65">{song.author}</span></>,
                    picture: <Cover title={song.title} url={song.artworkUrl} className="size-10" />,
                    value: song.plays,
                    label: text({ en: `${song.plays} times`, de: `${song.plays}-mal` }),
                  }))}
                />
              </Answer>
              {stats.artists.length > 0 && (
                <Answer title={stats.artists[1]?.plays === stats.artists[0].plays ? text({ en: "Several artists are level at the top", de: "Vorn liegen mehrere Künstler gleichauf" }) : text({ en: `You listen to ${stats.artists[0].name} the most`, de: `Am meisten hört ihr ${stats.artists[0].name}` })}>
                  <BarList rows={stats.artists.map((artist) => ({ key: artist.name, name: <span className="font-semibold">{artist.name}</span>, value: artist.plays, label: songs(artist.plays) }))} />
                </Answer>
              )}
              <Answer
                className="lg:col-span-2"
                title={text({ en: `${long[best.weekday]}s from ${best.from}:00 are the busiest`, de: `${long[best.weekday]}s ab ${best.from} Uhr ist am meisten los` })}
                note={text({ en: `${Math.round(best.share * 100)} percent of all songs play between ${best.from}:00 and ${best.to}:00 then. What runs after midnight belongs to the evening before.`, de: `Dann laufen bis ${best.to} Uhr ${Math.round(best.share * 100)} Prozent aller Lieder. Was nach Mitternacht läuft, zählt zum Abend davor.` })}
              >
                <Heat hours={stats.hours} days={weekdays(locale, "short")} longDays={long} />
              </Answer>
              <Answer
                title={trend}
                note={
                  stats.previous
                    ? text({ en: `${songs(stats.songs)} now, ${stats.previous.songs} ${before[period]}.`, de: `Jetzt ${songs(stats.songs)}, ${before[period]} ${stats.previous.songs}.` })
                    : period !== "all" && text({ en: "A comparison follows as soon as there are enough numbers from before.", de: "Ein Vergleich kommt, sobald es genug Zahlen von davor gibt." })
                }
              >
                <Columns
                  unit={text({ en: "songs", de: "Lieder" })}
                  data={stats.series.map((entry) => {
                    const monthly = entry.at.length === 7
                    return {
                      key: entry.at,
                      name: monthly ? text({ en: `in ${day(entry.at, { month: "long", year: "numeric" })}`, de: `im ${day(entry.at, { month: "long", year: "numeric" })}` }) : text({ en: `on ${day(entry.at, { weekday: "long", day: "numeric", month: "long" })}`, de: `am ${day(entry.at, { weekday: "long", day: "numeric", month: "long" })}` }),
                      short: day(entry.at, monthly ? { month: "short" } : period === "week" ? { weekday: "short" } : { day: "numeric", month: "numeric" }),
                      value: entry.songs,
                    }
                  })}
                />
              </Answer>
              <Answer
                title={people.length > 1 ? text({ en: `Of those who take part, ${people[0].name} adds the most songs`, de: `Von allen, die mitmachen, fügt ${people[0].name} die meisten Lieder hinzu` }) : text({ en: "You decide whether your name is here", de: "Du entscheidest, ob dein Name hier steht" })}
              >
                <BarList
                  rows={[
                    ...people.map((person) => ({ key: person.id, name: <span className="font-semibold">{person.name}</span>, value: person.songs, label: songs(person.songs) })),
                    ...(stats.someone ? [{ key: "someone", name: people.length ? text({ en: "Everyone else", de: "Alle anderen" }) : text({ en: "All of you together", de: "Alle zusammen" }), value: stats.someone, label: songs(stats.someone), quiet: true }] : []),
                    ...(stats.autoplay ? [{ key: "autoplay", name: text({ en: "Without a wish, for example autoplay", de: "Ohne Wunsch, zum Beispiel Autoplay" }), value: stats.autoplay, label: songs(stats.autoplay), quiet: true }] : []),
                  ]}
                />
                <div className="mt-7">
                  <MyStats onChange={() => void reload()} />
                </div>
              </Answer>
            </div>
          </div>
        )
      )}
      {!stats && loading && <div className="h-[480px] rounded-xl border border-border bg-card" role="status" aria-label={text({ en: "Loading", de: "Wird geladen" })} />}
      {children && <div className="mt-10">{children}</div>}
    </>
  )
}
