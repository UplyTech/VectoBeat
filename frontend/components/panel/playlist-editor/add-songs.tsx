"use client"

/** Adds songs. */
import { useState } from "react"
import { Plus, Search, X } from "lucide-react"
import { Cover } from "../cover"
import { clock, useBotWords } from "../use-music"
import { queryFor, useSongSearch } from "../use-song-search"
import { useText } from "@/lib/ui-language"

/** Search or link. One click puts the song at the end. */
export function AddSongs({ guildId, onAdd }: { guildId: string; onAdd: (_query: string) => Promise<boolean> }) {
  const text = useText()
  const words = useBotWords()
  const [query, setQuery] = useState("")
  const [adding, setAdding] = useState<string | null>(null)
  const { answer, code, searching } = useSongSearch(guildId, query)
  const add = async (wanted: string) => {
    setAdding(wanted)
    if ((await onAdd(wanted)) && wanted === query.trim()) setQuery("")
    setAdding(null)
  }
  const row = "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-foreground/8 disabled:opacity-50"
  return (
    <div>
      <div className="relative">
        <Search aria-hidden size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/55" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" aria-label={text({ en: "Add songs: search or paste a link", de: "Lieder hinzufügen: suchen oder Link einfügen" })} placeholder={text({ en: "Add songs: title, artist or link", de: "Lieder hinzufügen: Titel, Künstler oder Link" })} className="field pl-11 pr-12" />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label={text({ en: "Clear the search", de: "Suche leeren" })} className="absolute right-0 top-0 flex size-11 items-center justify-center text-foreground/60 hover:text-foreground">
            <X size={17} />
          </button>
        )}
      </div>
      {query.trim().length > 1 && (
        <div className="mt-2 rounded-xl border border-border bg-[#2a1848] p-1.5" role="status">
          {answer?.kind === "playlist" ? (
            <button type="button" disabled={adding !== null} onClick={() => void add(query.trim())} className={row}>
              <Plus aria-hidden size={18} className="shrink-0 text-primary" />
              <span className="min-w-0 truncate font-semibold">{text({ en: `Add all ${answer.count} songs of “${answer.name}”`, de: `Alle ${answer.count} Lieder aus „${answer.name}“ hinzufügen` })}</span>
            </button>
          ) : answer?.songs.length ? (
            answer.songs.map((song, i) => (
              <button key={`${queryFor(song)}-${i}`} type="button" disabled={adding !== null} onClick={() => void add(queryFor(song))} className={row}>
                <Cover title={song.title} url={song.artworkUrl} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{song.title}</span>
                  <span className="block truncate text-sm text-foreground/65">{song.author}</span>
                </span>
                <span className="text-sm tabular-nums text-foreground/60">{clock(song.duration)}</span>
                <Plus aria-hidden size={18} className="shrink-0 text-primary" />
              </button>
            ))
          ) : (
            <p className="px-2.5 py-2 text-foreground/70">{searching ? text({ en: "Searching …", de: "Wird gesucht …" }) : words(code ?? "nothing_found")}</p>
          )}
        </div>
      )}
    </div>
  )
}
