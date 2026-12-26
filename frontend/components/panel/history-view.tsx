"use client"

import { useMemo, useState } from "react"
import { RotateCcw } from "lucide-react"
import { Cover } from "./cover"
import { Empty, ViewHeader } from "./ui"
import { useMusicList, type Track } from "./use-music"
import { useText, useUiLanguage } from "@/lib/ui-language"

export function HistoryView({ guildId }: { guildId: string }) {
  const text = useText()
  const language = useUiLanguage()
  const { value, loading, run, error } = useMusicList<Track[]>(guildId, "history")
  const [filter, setFilter] = useState("")
  const [again, setAgain] = useState<string | null>(null)
  const locale = language === "de" ? "de-DE" : "en-GB"

  const days = useMemo(() => {
    const needle = filter.trim().toLowerCase()
    const groups = new Map<string, Track[]>()
    for (const track of value ?? []) {
      if (needle && !`${track.title} ${track.author} ${track.requesterName ?? ""}`.toLowerCase().includes(needle)) continue
      const day = new Date(track.playedAt ?? 0).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })
      groups.set(day, [...(groups.get(day) ?? []), track])
    }
    return [...groups]
  }, [value, filter, locale])

  const replay = async (track: Track) => {
    if (await run("play", { query: track.uri || `${track.title} ${track.author}` })) setAgain(track.title)
  }

  return (
    <>
      <ViewHeader title={text({ en: "History", de: "Verlauf" })} intro={text({ en: "The last 200 songs on this server. “What was that called?” is answered.", de: "Die letzten 200 Songs auf diesem Server. „Wie hieß der noch gleich?“ ist damit geklärt." })} />
      <input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={text({ en: "Search title, artist or person", de: "Titel, Künstler oder Person suchen" })} aria-label={text({ en: "Search the history", de: "Verlauf durchsuchen" })} className="field mb-6 max-w-md" />
      {(error || again) && (
        <p role="status" className={error ? "mb-4 text-amber-300" : "mb-4 text-emerald-400"}>
          {error ?? text({ en: `“${again}” is in the queue.`, de: `„${again}“ ist in der Warteschlange.` })}
        </p>
      )}
      {!loading && days.length === 0 && <Empty title={filter ? text({ en: "Nothing found", de: "Nichts gefunden" }) : text({ en: "Nothing played yet", de: "Noch nichts gespielt" })} />}
      {days.map(([day, tracks]) => (
        <section key={day} className="mb-8">
          <h2 className="mb-2 font-sans text-lg font-semibold tracking-normal text-foreground/70">{day}</h2>
          <ol className="border-t border-border">
            {tracks.map((track, i) => (
              <li key={`${track.playedAt}-${i}`} className="group flex items-center gap-3.5 border-b border-border/70 py-2.5">
                <time className="w-12 shrink-0 tabular-nums text-foreground/55">{new Date(track.playedAt ?? 0).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</time>
                <Cover title={track.title} url={track.artworkUrl} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{track.title}</span>
                  <span className="block truncate text-sm text-foreground/60">{[track.author, track.requesterName].filter(Boolean).join(" · ")}</span>
                </span>
                <button type="button" onClick={() => void replay(track)} aria-label={text({ en: `Play ${track.title} again`, de: `${track.title} noch einmal spielen` })} className="btn btn-sm btn-quiet">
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
