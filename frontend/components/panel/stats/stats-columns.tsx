"use client"

/** Songs, days and people. */
import { BarList, Columns, Heat } from "../charts"
import { Cover } from "../cover"
import { MyStats } from "../my-stats"
import { weekdays } from "../when"
import { useLocale, useText } from "@/lib/ui-language"
import { Answer, type Summary, type Period } from "./answer"

export const StatsColumns = ({ first, shared, stats, songs, long, best, trend, before, period, day, people, reload }: {
  first: { title: string; author: string; plays: number; artworkUrl: string | null } | undefined
  shared: boolean | undefined
  stats: Summary
  songs: (count: number) => string
  long: string[]
  best: { weekday: number; from: number; to: number; songs: number; share: number }
  trend: string
  before: Record<Period, string>
  period: Period
  day: (at: string, options: Intl.DateTimeFormatOptions) => string
  people: { id: string; name: string; avatar: string | null; songs: number }[]
  reload: () => Promise<void>
}) => {
  const text = useText()
  const locale = useLocale()

  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Answer title={!first || first.plays < 2 || shared ? text({ en: "No song is ahead of the others yet", de: "Noch liegt kein Lied vorn" }) : text({ en: `You play “${first.title}” the most`, de: `Am häufigsten läuft „${first.title}“` })}>
        <BarList
          rows={stats.top.map((song) => ({
            key: `${song.title}-${song.author}`,
            name: <><span className="font-semibold">{song.title}</span> <span className="text-foreground/65">{song.author}</span></>,
            picture: <Cover title={song.title} url={song.artworkUrl} className="size-10" />,
            value: song.plays,
            label: text({ en: `${song.plays} times`, de: `${song.plays}-mal` }),
          }))} />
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
        note={stats.previous
          ? text({ en: `${songs(stats.songs)} now, ${stats.previous.songs} ${before[period]}.`, de: `Jetzt ${songs(stats.songs)}, ${before[period]} ${stats.previous.songs}.` })
          : period !== "all" && text({ en: "A comparison follows as soon as there are enough numbers from before.", de: "Ein Vergleich kommt, sobald es genug Zahlen von davor gibt." })}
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
          })} />
      </Answer>
      <Answer
        title={people.length > 1 ? text({ en: `Of those who take part, ${people[0].name} adds the most songs`, de: `Von allen, die mitmachen, fügt ${people[0].name} die meisten Lieder hinzu` }) : text({ en: "You decide whether your name is here", de: "Du entscheidest, ob dein Name hier steht" })}
      >
        <BarList
          rows={[
            ...people.map((person) => ({ key: person.id, name: <span className="font-semibold">{person.name}</span>, value: person.songs, label: songs(person.songs) })),
            ...(stats.someone ? [{ key: "someone", name: people.length ? text({ en: "Everyone else", de: "Alle anderen" }) : text({ en: "All of you together", de: "Alle zusammen" }), value: stats.someone, label: songs(stats.someone), quiet: true }] : []),
            ...(stats.autoplay ? [{ key: "autoplay", name: text({ en: "Without a wish, for example autoplay", de: "Ohne Wunsch, zum Beispiel Autoplay" }), value: stats.autoplay, label: songs(stats.autoplay), quiet: true }] : []),
          ]} />
        <div className="mt-7">
          <MyStats onChange={() => void reload()} />
        </div>
      </Answer>
    </div>
  )
}
