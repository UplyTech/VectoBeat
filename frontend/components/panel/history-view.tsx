"use client"

import { useMemo, useState } from "react"
import { ListPlus, RotateCcw } from "lucide-react"
import { Cover } from "./cover"
import { DAY_STARTS } from "./evenings"
import { Popover } from "./popover"
import { Empty, ViewHeader } from "./ui"
import { useBot, useBotAction } from "./use-bot"
import type { Track } from "./use-music"
import { queryFor } from "./use-song-search"
import { useLocale, useText } from "@/lib/ui-language"

const SHIFT = DAY_STARTS * 3_600_000

/** Keeps the songs of one evening under a name. */
function SaveEvening({ day, onSave }: { day: string; onSave: (_name: string) => Promise<boolean> }) {
  const text = useText()
  const [name, setName] = useState(day)
  const [busy, setBusy] = useState(false)
  return (
    <Popover label={text({ en: `Save ${day} as a playlist`, de: `${day} als Playlist speichern` })} title={false} align="right" button={<><ListPlus size={16} /> {text({ en: "As a playlist", de: "Als Playlist" })}</>} buttonClass="btn btn-sm btn-line whitespace-nowrap">
      {(close) => (
        <form
          className="grid gap-2.5 p-2"
          onSubmit={(event) => {
            event.preventDefault()
            setBusy(true)
            void onSave(name.trim()).then((saved) => {
              setBusy(false)
              if (saved) close()
            })
          }}
        >
          <input autoFocus value={name} onChange={(event) => setName(event.target.value)} required maxLength={50} aria-label={text({ en: "Name of the playlist", de: "Name der Playlist" })} className="field" />
          <p className="px-1 text-base text-foreground/65">{text({ en: "Each song comes once, in the order it played.", de: "Jedes Lied kommt einmal, in der Reihenfolge des Abends." })}</p>
          <button type="submit" disabled={busy || !name.trim()} className="btn btn-flow disabled:opacity-50">{busy ? text({ en: "Being saved …", de: "Wird gespeichert …" }) : text({ en: "Save", de: "Speichern" })}</button>
        </form>
      )}
    </Popover>
  )
}

export function HistoryView({ guildId, playlists = false }: { guildId: string; /** The plan includes playlists. */ playlists?: boolean }) {
  const text = useText()
  const locale = useLocale()
  const { value, loading, error } = useBot<Track[]>(guildId, "history")
  const { run, say } = useBotAction(guildId)
  const [filter, setFilter] = useState("")
  const needle = filter.trim().toLowerCase()

  const evenings = useMemo(() => {
    const groups = new Map<string, Track[]>()
    for (const track of value ?? []) {
      if (!track.playedAt || (needle && !`${track.title} ${track.author} ${track.requesterName ?? ""}`.toLowerCase().includes(needle))) continue
      // Songs until six in the morning belong to the evening before.
      const day = new Date(Date.parse(track.playedAt) - SHIFT).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })
      groups.set(day, [...(groups.get(day) ?? []), track])
    }
    return [...groups]
  }, [value, needle, locale])

  const replay = async (track: Track) => {
    if (await run("play", { query: queryFor(track) })) say(text({ en: `“${track.title}” is in the queue`, de: `„${track.title}“ ist in der Warteschlange` }))
  }
  const save = async (name: string, tracks: Track[]) => {
    const answer = await run<{ name: string; title: string; count: number; missing: number }>("playlist-from-evening", { name, from: tracks[tracks.length - 1].playedAt, to: tracks[0].playedAt })
    if (!answer) return false
    const missing = answer.missing ? ` ${text({ en: `${answer.missing} were not found again.`, de: `${answer.missing} waren nicht mehr zu finden.` })}` : ""
    say(text({ en: `“${answer.title}” has ${answer.count} songs.`, de: `„${answer.title}“ hat ${answer.count} Lieder.` }) + missing, () => run("playlist-delete", { name: answer.name }))
    return true
  }

  return (
    <>
      <ViewHeader title={text({ en: "History", de: "Verlauf" })} intro={text({ en: "The last 500 songs on this server. “What was that called?” is answered. Who added a song stands here for one day, longer only for people who have switched on their statistics.", de: "Die letzten 500 Lieder auf diesem Server. „Wie hieß das noch gleich?“ ist damit geklärt. Wer ein Lied hinzugefügt hat, steht hier einen Tag lang, länger nur bei Leuten, die ihre Statistik eingeschaltet haben." })} />
      <input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={text({ en: "Search title, artist or person", de: "Titel, Künstler oder Person suchen" })} aria-label={text({ en: "Search the history", de: "Verlauf durchsuchen" })} className="field mb-6 max-w-md" />
      {error && <p role="alert" className="mb-4 text-amber-300">{error}</p>}
      {!loading && !error && evenings.length === 0 && <Empty title={filter ? text({ en: "Nothing found", de: "Nichts gefunden" }) : text({ en: "Nothing played yet", de: "Noch nichts gespielt" })} mood={filter ? "search" : "sleep"}>{filter ? text({ en: "Not in the last 500 songs. Try fewer letters.", de: "In den letzten 500 Liedern steckt es nicht. Versuch es mit weniger Buchstaben." }) : text({ en: "Once the first song has played, it stands here.", de: "Sobald das erste Lied gelaufen ist, steht es hier." })}</Empty>}
      {evenings.map(([day, tracks]) => (
        <section key={day} className="mb-9">
          <div className="mb-2 flex min-h-11 items-center justify-between gap-4 max-lg:sticky max-lg:top-16 max-lg:z-10 max-sm:-mx-3 max-lg:bg-background max-sm:px-3 max-lg:py-2">
            <h2 className="font-sans text-xl font-semibold tracking-normal">{day.replace(/(\d\.?) /, "$1\u00a0")}</h2>
            {playlists && !needle && <SaveEvening day={day} onSave={(name) => save(name, tracks)} />}
          </div>
          <ol className="border-t border-border">
            {tracks.map((track, i) => (
              <li key={`${track.playedAt}-${i}`} className="group flex items-center gap-3.5 border-b border-border/70 py-2.5">
                <time dateTime={track.playedAt} className="w-12 shrink-0 tabular-nums text-foreground/60">{new Date(track.playedAt ?? 0).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</time>
                <Cover title={track.title} url={track.artworkUrl} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{track.title}</span>
                  <span className="flex gap-3 text-sm text-foreground/65">
                    <span className="truncate">{track.author}</span>
                    {track.requesterName && <span className="shrink-0 text-foreground/80"><span className="sr-only">{text({ en: "added by", de: "hinzugefügt von" })} </span>{track.requesterName}</span>}
                  </span>
                </span>
                <button type="button" onClick={() => void replay(track)} aria-label={text({ en: `Play ${track.title} again`, de: `${track.title} noch mal spielen` })} className="btn btn-sm btn-quiet">
                  <RotateCcw size={16} /> <span className="hidden sm:inline">{text({ en: "Again", de: "Noch mal" })}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  )
}
