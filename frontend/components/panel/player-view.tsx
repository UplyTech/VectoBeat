"use client"

import { useRef, useState, type DragEvent, type FormEvent } from "react"
import Image from "next/image"
import { ArrowDown, ArrowUp, GripVertical, Pause, Play, Plus, Repeat, Repeat1, Shuffle, SkipForward, Square, Trash2, Volume2, X } from "lucide-react"
import { Cover } from "./cover"
import { Block, Empty, ViewHeader } from "./ui"
import { clock, usePlayer, type PlayerState } from "./use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const LOOPS = ["off", "queue", "track"] as const

export function PlayerView({ guildId }: { guildId: string }) {
  const text = useText()
  const { state, position, loading, act, error, clearError } = usePlayer(guildId)
  const [query, setQuery] = useState("")
  const [channelId, setChannelId] = useState("")
  const [adding, setAdding] = useState(false)
  const [volume, setVolume] = useState<number | null>(null)
  const [seek, setSeek] = useState<number | null>(null)
  const [dragged, setDragged] = useState<number | null>(null)
  /** Read out by screen readers after sorting and removing. */
  const [note, setNote] = useState("")
  const list = useRef<HTMLOListElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState<number | null>(null)

  const song = state?.nowPlaying ?? null
  const playing = Boolean(song) && !state?.paused
  const queue = state?.queue ?? []
  const total = queue.reduce((sum, track) => sum + track.duration, 0)
  const shownPosition = seek ?? position
  const channel = state?.channels.find((entry) => entry.id === state.channelId)

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!query.trim()) return
    setAdding(true)
    if (await act("play", { query, channelId: channelId || undefined })) setQuery("")
    setAdding(false)
  }
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= queue.length) return
    const next = [...queue]
    next.splice(to, 0, next.splice(from, 1)[0])
    setNote(text({ en: `${next[to].title}: now number ${to + 1} of ${next.length}`, de: `${next[to].title}: jetzt Platz ${to + 1} von ${next.length}` }))
    void act("move", { from, to }, { queue: next })
  }
  /** Moving or removing a row takes the button away from under the focus, so it is put back by hand. */
  const refocus = (index: number, ...parts: string[]) =>
    window.setTimeout(() => {
      const found = parts.map((part) => list.current?.querySelector<HTMLElement>(`[data-row="${index}"] [data-part="${part}"]:not(:disabled)`)).find((button) => button?.getClientRects().length)
      ;(found ?? search.current)?.focus()
    })
  const step = (from: number, to: number) => {
    move(from, to)
    refocus(to, ...(to > from ? ["down", "up"] : ["up", "down"]), "remove")
  }
  const remove = (index: number, title: string) => {
    setNote(text({ en: `${title} removed`, de: `${title} entfernt` }))
    void act("remove", { index, title }, { queue: queue.filter((_, k) => k !== index) })
    refocus(Math.min(index, queue.length - 2), "remove")
  }
  const drop = (event: DragEvent, to: number) => {
    event.preventDefault()
    if (dragged !== null) move(dragged, to)
    setDragged(null)
    setOver(null)
  }
  const nextLoop = () => {
    const mode = LOOPS[(LOOPS.indexOf(state?.loop ?? "off") + 1) % LOOPS.length]
    void act("loop", { mode }, { loop: mode } as Partial<PlayerState>)
  }
  const loopLabel = {
    off: text({ en: "Repeat: off", de: "Wiederholen: aus" }),
    queue: text({ en: "Repeat: queue", de: "Wiederholen: Warteschlange" }),
    track: text({ en: "Repeat: this song", de: "Wiederholen: dieser Song" }),
  }[state?.loop ?? "off"]

  return (
    <>
      <ViewHeader
        title={text({ en: "Player", de: "Player" })}
        intro={
          channel
            ? text({ en: `In “${channel.name}”, ${channel.listeners} listening`, de: `In „${channel.name}“, ${channel.listeners} hören zu` })
            : text({ en: "The bot is not in a voice channel at the moment.", de: "Der Bot ist gerade in keinem Sprachkanal." })
        }
      />

      <p role="status" className="sr-only">
        {song && (playing ? text({ en: `Playing now: ${song.title}`, de: `Läuft gerade: ${song.title}` }) : text({ en: `Paused: ${song.title}`, de: `Pausiert: ${song.title}` }))}
      </p>
      <p role="status" className="sr-only">
        {note}
      </p>
      {error && (
        <p role="alert" className="mb-5 flex items-center justify-between gap-4 rounded-lg border border-amber-400/50 bg-amber-400/10 px-4 py-3">
          {error}
          <button type="button" onClick={clearError} aria-label={text({ en: "Close", de: "Schließen" })} className="p-1">
            <X size={18} />
          </button>
        </p>
      )}

      <section className="grid items-center gap-x-10 gap-y-6 overflow-hidden rounded-2xl border border-border bg-[#150f1f] p-5 sm:p-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="relative mx-auto aspect-square w-44 sm:w-56 lg:w-full">
          <Image src="/3d/record-04.webp" alt="" fill sizes="260px" className={cn("object-contain", playing && "backdrop-turn")} style={{ animationDuration: "4s" }} priority />
          {song?.artworkUrl && <Cover title={song.title} url={song.artworkUrl} className="absolute left-1/2 top-1/2 size-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full" />}
        </div>
        <div className="min-w-0">
          <p className="font-display truncate text-3xl font-extrabold leading-tight sm:text-5xl">{song?.title ?? (loading ? "…" : text({ en: "Nothing playing", de: "Gerade ist Ruhe" }))}</p>
          <p className="mt-1.5 truncate text-lg text-foreground/70">
            {song ? [song.author, song.requester && text({ en: `added by ${song.requester}`, de: `von ${song.requester}` })].filter(Boolean).join(" · ") : text({ en: "Add a song below, then it starts.", de: "Füg unten einen Song hinzu, dann geht es los." })}
          </p>

          <div className="mt-6">
            <input
              type="range"
              min={0}
              max={song?.duration || 1}
              step={1000}
              value={song ? shownPosition : 0}
              disabled={!song}
              aria-label={text({ en: "Position in the song", de: "Stelle im Song" })}
              aria-valuetext={clock(shownPosition)}
              onChange={(event) => setSeek(Number(event.target.value))}
              onPointerUp={() => seek !== null && void act("seek", { position: seek }, { position: seek }).then(() => setSeek(null))}
              onKeyUp={() => seek !== null && void act("seek", { position: seek }, { position: seek }).then(() => setSeek(null))}
              className="slider w-full"
              style={{ "--fill": `${song ? (shownPosition / song.duration) * 100 : 0}%` } as React.CSSProperties}
            />
            <p className="mt-1.5 flex justify-between text-sm tabular-nums text-foreground/60">
              <span>{clock(song ? shownPosition : 0)}</span>
              <span>{clock(song?.duration ?? 0)}</span>
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!song}
              onClick={() => void act(state?.paused ? "resume" : "pause", undefined, { paused: !state?.paused })}
              aria-label={playing ? text({ en: "Pause", de: "Pause" }) : text({ en: "Play", de: "Abspielen" })}
              className="btn-flow flex size-14 items-center justify-center rounded-full disabled:opacity-40"
            >
              {playing ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" className="ml-0.5" />}
            </button>
            {[
              { action: "skip", label: text({ en: "Skip", de: "Überspringen" }), Icon: SkipForward, off: !song },
              { action: "stop", label: text({ en: "Stop and empty the queue", de: "Stoppen und Warteschlange leeren" }), Icon: Square, off: !state?.connected },
              { action: "shuffle", label: text({ en: "Shuffle the queue", de: "Warteschlange mischen" }), Icon: Shuffle, off: queue.length < 2 },
            ].map(({ action, label, Icon, off }) => (
              <button key={action} type="button" disabled={off} title={label} aria-label={label} onClick={() => void act(action)} className="flex size-12 items-center justify-center rounded-full border border-foreground/20 transition-colors hover:border-primary hover:text-primary disabled:opacity-35 disabled:hover:border-foreground/20 disabled:hover:text-current">
                <Icon size={20} />
              </button>
            ))}
            <button type="button" disabled={!state?.connected} title={loopLabel} aria-label={loopLabel} onClick={nextLoop} className={cn("flex size-12 items-center justify-center rounded-full border transition-colors disabled:opacity-35", state?.loop && state.loop !== "off" ? "border-primary text-primary" : "border-foreground/20 hover:border-primary hover:text-primary")}>
              {state?.loop === "track" ? <Repeat1 size={20} /> : <Repeat size={20} />}
            </button>
            <label className="flex min-w-[180px] flex-1 items-center gap-3 sm:ml-3 sm:max-w-[280px]">
              <Volume2 aria-hidden size={20} className="shrink-0 text-foreground/60" />
              <span className="sr-only">{text({ en: "Volume", de: "Lautstärke" })}</span>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                disabled={!state?.connected}
                value={volume ?? state?.volume ?? 100}
                aria-valuetext={`${volume ?? state?.volume ?? 100} %`}
                onChange={(event) => setVolume(Number(event.target.value))}
                onPointerUp={() => volume !== null && void act("volume", { value: volume }, { volume }).then(() => setVolume(null))}
                onKeyUp={() => volume !== null && void act("volume", { value: volume }, { volume }).then(() => setVolume(null))}
                className="slider w-full"
                style={{ "--fill": `${(volume ?? state?.volume ?? 100) / 2}%` } as React.CSSProperties}
              />
              <span className="w-12 text-right text-sm tabular-nums text-foreground/70">{volume ?? state?.volume ?? 100}%</span>
            </label>
          </div>
        </div>
      </section>

      <form onSubmit={(event) => void add(event)} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <input ref={search} value={query} onChange={(event) => setQuery(event.target.value)} aria-label={text({ en: "Song or link", de: "Song oder Link" })} placeholder={text({ en: "Title, artist or link to a song or playlist", de: "Titel, Künstler oder Link zu Song oder Playlist" })} className="field sm:flex-1" />
        {state && !state.connected && (
          <select value={channelId} onChange={(event) => setChannelId(event.target.value)} aria-label={text({ en: "Voice channel", de: "Sprachkanal" })} className="field sm:w-56">
            <option value="">{text({ en: "Where people are", de: "Wo Leute sind" })}</option>
            {state.channels.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        )}
        <button type="submit" disabled={adding || !query.trim()} className="btn btn-line disabled:opacity-50">
          <Plus size={18} /> {adding ? text({ en: "Searching …", de: "Wird gesucht …" }) : text({ en: "Add", de: "Hinzufügen" })}
        </button>
      </form>

      <Block
        className="mt-5"
        title={text({ en: "Up next", de: "Als Nächstes" })}
        note={queue.length ? text({ en: `${state?.queueLength} songs, ${clock(total)}`, de: `${state?.queueLength} Songs, ${clock(total)}` }) : undefined}
        actions={
          queue.length > 0 && (
            <button type="button" onClick={() => void act("clear", undefined, { queue: [], queueLength: 0 })} className="btn btn-sm btn-line">
              <Trash2 size={15} /> {text({ en: "Empty", de: "Leeren" })}
            </button>
          )
        }
      >
        {queue.length === 0 ? (
          <Empty title={text({ en: "Nothing waiting", de: "Niemand wartet" })}>{text({ en: "New songs land here, whether they come from Discord or from this page.", de: "Neue Songs landen hier, egal ob sie aus Discord oder von dieser Seite kommen." })}</Empty>
        ) : (
          <ol ref={list} className="-mx-2">
            {queue.map((track, i) => (
              <li
                key={`${track.title}-${i}`}
                data-row={i}
                draggable
                onDragStart={() => setDragged(i)}
                onDragEnd={() => {
                  setDragged(null)
                  setOver(null)
                }}
                onDragOver={(event) => {
                  event.preventDefault()
                  setOver(i)
                }}
                onDrop={(event) => drop(event, i)}
                className={cn("flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-foreground/5", dragged === i && "opacity-40", over === i && dragged !== i && "bg-primary/12")}
              >
                <GripVertical size={18} className="hidden shrink-0 cursor-grab text-foreground/35 md:block" />
                <span className="w-5 shrink-0 text-right tabular-nums text-foreground/55">{i + 1}</span>
                <Cover title={track.title} url={track.artworkUrl} className="size-11" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{track.title}</span>
                  <span className="block truncate text-sm text-foreground/60">{[track.author, track.requester].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="hidden text-sm tabular-nums text-foreground/60 sm:block">{clock(track.duration)}</span>
                <span className="flex shrink-0">
                  <button type="button" disabled={i === 0} data-part="up" onClick={() => step(i, i - 1)} aria-label={text({ en: `Move ${track.title} up`, de: `${track.title} nach oben` })} className="hidden p-2 text-foreground/55 hover:text-foreground disabled:opacity-25 sm:block">
                    <ArrowUp size={17} />
                  </button>
                  <button type="button" disabled={i === queue.length - 1} data-part="down" onClick={() => step(i, i + 1)} aria-label={text({ en: `Move ${track.title} down`, de: `${track.title} nach unten` })} className="p-2 text-foreground/55 hover:text-foreground disabled:opacity-25">
                    <ArrowDown size={17} />
                  </button>
                  <button type="button" data-part="remove" onClick={() => remove(i, track.title)} aria-label={text({ en: `Remove ${track.title}`, de: `${track.title} entfernen` })} className="p-2 text-foreground/55 hover:text-red-400">
                    <X size={18} />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Block>
    </>
  )
}
