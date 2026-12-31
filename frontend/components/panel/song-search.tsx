"use client"

import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react"
import { ListMusic, Plus, Search, X } from "lucide-react"
import { Cover } from "./cover"
import { usePlayer } from "./player-context"
import { clock, useBotWords } from "./use-music"
import { queryFor, useSongSearch } from "./use-song-search"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Option = { key: string; query: string; title: string; note: string[]; cover: { title: string; url?: string | null } | null; count?: number }

/** Search field with suggestions. A pasted link is recognised at once. */
export function SongSearch({ inputRef, disabled }: { inputRef?: RefObject<HTMLInputElement | null>; disabled?: boolean }) {
  const text = useText()
  const words = useBotWords()
  const id = useId()
  const own = useRef<HTMLInputElement>(null)
  const input = inputRef ?? own
  const { guildId, act, state } = usePlayer()
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(-1)
  /** Enter was pressed before the answer was there: the first song is marked as soon as it is. */
  const [eager, setEager] = useState(false)
  const { answer, code, searching, now } = useSongSearch(guildId, query)
  const songsText = (count: number) => text({ en: count === 1 ? "1 song" : `${count} songs`, de: count === 1 ? "1 Lied" : `${count} Lieder` })

  const options: Option[] =
    answer?.kind === "playlist"
      ? [{ key: "playlist", query: query.trim(), title: answer.name || "Playlist", note: ["Playlist", songsText(answer.count), clock(answer.duration)], cover: null, count: answer.count }]
      : (answer?.songs ?? []).map((song, i) => ({ key: `${i}-${song.uri ?? song.title}`, query: queryFor(song), title: song.title, note: [song.author], cover: { title: song.title, url: song.artworkUrl }, }))
  const shown = open && query.trim().length > 1
  const active = shown ? Math.min(picked, options.length - 1) : -1

  useEffect(() => {
    if (!eager || searching) return
    setEager(false)
    setPicked(0)
  }, [eager, searching])

  const add = (option: Option) => {
    setQuery("")
    setOpen(false)
    setPicked(-1)
    input.current?.focus()
    const waits = Boolean(state?.nowPlaying)
    void act<{ added: number; title: string }>("play", { query: option.query }, {
      done: ({ added, title }) =>
        added > 1
          ? text({ en: `${added} songs added`, de: `${added} Lieder hinzugefügt` })
          : waits
            ? text({ en: `“${title}” is in the queue`, de: `„${title}“ ist in der Warteschlange` })
            : text({ en: `“${title}” is playing`, de: `„${title}“ läuft` }),
    })
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      setOpen(true)
      if (options.length) setPicked(event.key === "ArrowDown" ? (active + 1) % options.length : active <= 0 ? options.length - 1 : active - 1)
    } else if (event.key === "Enter") {
      event.preventDefault()
      if (!query.trim()) return
      if (active >= 0 && !searching) return add(options[active])
      // An older bot has no suggestions. It still plays the first song it finds.
      if (code === "unknown_action") return add({ key: "", query: query.trim(), title: query, note: [], cover: null })
      setOpen(true)
      setEager(true)
      now()
    } else if (event.key === "Escape" && (shown || query)) {
      event.preventDefault()
      event.stopPropagation()
      if (shown) setOpen(false)
      else setQuery("")
      setPicked(-1)
    }
  }

  return (
    <div className="relative" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <Search aria-hidden size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-foreground/55" />
      <input
        ref={input}
        value={query}
        disabled={disabled}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
          setPicked(-1)
          setEager(false)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        role="combobox"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        aria-label={text({ en: "Search for a song or paste a link", de: "Lied suchen oder Link einfügen" })}
        placeholder={text({ en: "Title, artist or link", de: "Titel, Künstler oder Link" })}
        autoComplete="off"
        enterKeyHint="search"
        className="field min-h-14 rounded-xl pl-12 pr-12 text-base"
      />
      {query && (
        <button type="button" onClick={() => { setQuery(""); setPicked(-1); input.current?.focus() }} aria-label={text({ en: "Clear the search", de: "Suche leeren" })} className="absolute right-1.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-foreground/55 hover:text-foreground">
          <X size={18} />
        </button>
      )}
      <p role="status" className="sr-only">
        {shown && !searching && (answer ? text({ en: `${options.length} results`, de: `${options.length} Treffer` }) : "")}
      </p>
      <div className={cn("absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-[#2a1848] shadow-[0_18px_50px_rgba(0,0,0,0.65)]", !shown && "hidden")}>
        <ul id={`${id}-list`} role="listbox" aria-label={text({ en: "Songs", de: "Lieder" })} className={cn("p-1.5 transition-opacity", options.length === 0 && "hidden", searching && "opacity-60")}>
          {options.map((option, i) => (
            <li
              key={option.key}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(event) => event.preventDefault()}
              onPointerMove={() => setPicked(i)}
              onClick={() => add(option)}
              className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2", i === active && "bg-foreground/8")}
            >
              {option.cover ? <Cover title={option.cover.title} url={option.cover.url} className="size-11" /> : <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary"><ListMusic size={22} /></span>}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{option.title}</span>
                <span className="flex gap-3 truncate text-sm text-foreground/65">
                  {option.note.map((part) => (
                    <span key={part} className="truncate">{part}</span>
                  ))}
                </span>
              </span>
              <Plus aria-hidden size={18} className={cn("shrink-0", i === active ? "text-primary" : "text-foreground/45")} />
            </li>
          ))}
        </ul>
        {options.length === 0 && (
          <p className="px-4 py-4 text-foreground/70">
            {searching ? text({ en: "Searching …", de: "Wird gesucht …" }) : code === "unknown_action" ? text({ en: "Press Enter and the first match plays.", de: "Drück Enter, dann läuft der erste Treffer." }) : code ? words(code) : text({ en: "Nothing found. Try another title or a link.", de: "Nichts gefunden. Versuch einen anderen Titel oder einen Link." })}
          </p>
        )}
      </div>
    </div>
  )
}
