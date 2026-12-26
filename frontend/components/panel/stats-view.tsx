"use client"

import { useMemo, type ReactNode } from "react"
import { Cover } from "./cover"
import { Block, Empty, ViewHeader } from "./ui"
import { clock, useMusicList, type Track } from "./use-music"
import { useLocale, useText } from "@/lib/ui-language"

const count = <K,>(items: Track[], key: (track: Track) => K | null | undefined) => {
  const totals = new Map<K, number>()
  for (const item of items) {
    const name = key(item)
    if (name !== null && name !== undefined) totals.set(name, (totals.get(name) ?? 0) + 1)
  }
  return [...totals].sort((a, b) => b[1] - a[1])
}

/** What a server listens to. Worked out from its song history. */
export const summarize = (tracks: Track[]) => {
  const hours = Array.from({ length: 24 }, () => 0)
  for (const track of tracks) if (track.playedAt) hours[new Date(track.playedAt).getHours()] += 1
  return {
    songs: count(tracks, (track) => track.title).map(([title, plays]) => ({ title, plays, track: tracks.find((entry) => entry.title === title) as Track })),
    artists: count(tracks, (track) => track.author || null),
    people: count(tracks, (track) => track.requesterName),
    hours,
    duration: tracks.reduce((sum, track) => sum + track.duration, 0),
  }
}

export function StatsView({ guildId, children }: { guildId: string; children?: ReactNode }) {
  const text = useText()
  const locale = useLocale()
  const { value, loading, error } = useMusicList<Track[]>(guildId, "history")
  const tracks = useMemo(() => value ?? [], [value])
  const stats = useMemo(() => summarize(tracks), [tracks])
  const since = tracks.at(-1)?.playedAt
  const busiest = stats.hours.indexOf(Math.max(...stats.hours))
  const top = Math.max(1, ...stats.hours)

  return (
    <>
      <ViewHeader
        title={text({ en: "Statistics", de: "Statistik" })}
        intro={since ? text({ en: `From the last ${tracks.length} songs, since ${new Date(since).toLocaleDateString(locale, { day: "numeric", month: "long" })}.`, de: `Aus den letzten ${tracks.length} Songs, seit dem ${new Date(since).toLocaleDateString(locale, { day: "numeric", month: "long" })}.` }) : text({ en: "What your server listens to.", de: "Was dein Server hört." })}
      />
      {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
      {!loading && tracks.length === 0 ? (
        <Empty title={text({ en: "Still quiet here", de: "Hier ist es noch still" })}>{text({ en: "After the first evening you see your top songs, the busiest hours and who adds the most.", de: "Nach dem ersten Abend siehst du eure Top-Songs, die vollsten Stunden und wer am meisten beiträgt." })}</Empty>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Block title={text({ en: "Played most", de: "Am meisten gespielt" })}>
            <ol className="space-y-2.5">
              {stats.songs.slice(0, 8).map((song, i) => (
                <li key={song.title} className="grid grid-cols-[24px_44px_minmax(0,1fr)_auto] items-center gap-3">
                  <span className="font-display text-lg font-extrabold text-primary">{i + 1}</span>
                  <Cover title={song.title} url={song.track.artworkUrl} className="size-11" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{song.title}</span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${(song.plays / stats.songs[0].plays) * 100}%` }} />
                    </span>
                  </span>
                  <span className="tabular-nums text-foreground/70">{song.plays}×</span>
                </li>
              ))}
            </ol>
          </Block>
          <div className="grid content-start gap-5">
            <Block title={text({ en: "Together you listened for", de: "Zusammen gehört" })}>
              <p className="font-display text-4xl font-extrabold tabular-nums">{text({ en: `${Math.round(stats.duration / 3_600_000)} hours`, de: `${Math.round(stats.duration / 3_600_000)} Stunden` })}</p>
              <p className="mt-1 text-foreground/60">{text({ en: `${stats.songs.length} different songs, ${clock(stats.duration / Math.max(1, tracks.length))} on average`, de: `${stats.songs.length} verschiedene Songs, im Schnitt ${clock(stats.duration / Math.max(1, tracks.length))}` })}</p>
            </Block>
            <Block title={text({ en: "Who adds the most", de: "Wer am meisten beiträgt" })}>
              <ul className="space-y-2">
                {stats.people.slice(0, 5).map(([name, plays]) => (
                  <li key={name} className="flex justify-between gap-4">
                    <span className="truncate font-medium">{name}</span>
                    <span className="tabular-nums text-foreground/65">{text({ en: `${plays} songs`, de: `${plays} Songs` })}</span>
                  </li>
                ))}
              </ul>
            </Block>
          </div>
          <Block className="lg:col-span-2" title={text({ en: "When it gets loud", de: "Wann es laut wird" })} note={text({ en: `Busiest around ${busiest}:00`, de: `Am meisten los gegen ${busiest} Uhr` })}>
            <div className="flex h-40 items-end gap-1" role="img" aria-label={`${text({ en: "Songs per hour of the day", de: "Songs pro Stunde des Tages" })}: ${stats.hours.flatMap((songs, hour) => (songs ? [`${hour}:00 – ${songs}`] : [])).join(", ")}`}>
              {stats.hours.map((songs, hour) => (
                <span key={hour} title={text({ en: `${hour}:00: ${songs} songs`, de: `${hour} Uhr: ${songs} Songs` })} className="min-w-0 flex-1 rounded-t" style={{ height: `${Math.max(2, (songs / top) * 100)}%`, background: hour === busiest ? "#ff8a1e" : "#8f5bff" }} />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-sm tabular-nums text-foreground/55">
              {[0, 6, 12, 18, 23].map((hour) => (
                <span key={hour}>{hour}:00</span>
              ))}
            </div>
          </Block>
        </div>
      )}
      {children}
    </>
  )
}
