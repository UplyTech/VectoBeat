"use client"

import { useRef, useState, type CSSProperties, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowDown, ArrowUp, ChevronDown, Disc3, EllipsisVertical, GripVertical, ListStart, Repeat, Repeat1, Shuffle, SlidersHorizontal, Square, Trash2, Tv, Volume2, X } from "lucide-react"
import { BotAway } from "./bot-away"
import { Cover } from "./cover"
import { usePlayerColour } from "./cover-colour"
import { Ground } from "./ground"
import { useOwnRecord } from "@/components/community/use-own-record"
import { PlayingBars, SpinningRecord } from "./spinning-record"
import { LyricsPane } from "./lyrics"
import { usePlayer, usePosition } from "./player-context"
import { Choices, Popover, type Choice } from "./popover"
import { ServerIcon, type PanelServer } from "./server-switch"
import { SongSearch } from "./song-search"
import { Face, Faces, PauseButton, SkipButton, VolumeSlider } from "./transport"
import { Block, Empty } from "./ui"
import { useSort } from "./use-sort"
import { clock, type RecordLabel, type Sound, type Track } from "./use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const LOOPS = ["off", "queue", "track"] as const
const ROUND = "flex size-12 shrink-0 items-center justify-center rounded-full border border-foreground/20 transition-colors hover:border-primary hover:text-primary disabled:opacity-35 disabled:hover:border-foreground/20 disabled:hover:text-current"

export function PlayerView({ server }: { server: PanelServer }) {
  const text = useText()
  const { state, loading, away } = usePlayer()
  const [lyrics, setLyrics] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  return (
    <>
      <h1 className="sr-only">{text({ en: "Player", de: "Player" })}</h1>
      <BotAway />
      {/* Without any answer nobody knows what is playing, so the page does not claim anything. */}
      <fieldset hidden={!loading && !state} disabled={away} className={cn("min-w-0", away && "opacity-60 grayscale")}>
        <BotRows mayInvite={!server.team} />
        <Deck server={server} loading={loading} />
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
          <div className="min-w-0">
            <SongSearch inputRef={search} />
            <Queue search={search} loading={loading || !state} />
          </div>
          <section className="rounded-xl border border-border bg-card p-5 lg:sticky lg:top-6 lg:p-6">
            <h2 className="font-sans text-lg font-semibold tracking-normal max-lg:hidden">{text({ en: "Lyrics", de: "Liedtext" })}</h2>
            <button type="button" aria-expanded={lyrics} onClick={() => setLyrics(!lyrics)} className="-m-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between p-2 text-lg font-semibold lg:hidden">
              {text({ en: "Lyrics", de: "Liedtext" })} <ChevronDown aria-hidden size={20} className={cn("transition-transform", lyrics && "rotate-180")} />
            </button>
            <LyricsPane className={cn("mt-4", !lyrics && "max-lg:hidden")} />
          </section>
        </div>
      </fieldset>
    </>
  )
}

/** One line per bot, only if there are further ones. The chosen line is the player below. */
function BotRows({ mayInvite }: { mayInvite: boolean }) {
  const text = useText()
  const { state, bot, pickBot } = usePlayer()
  const players = state?.players ?? []
  const rows = players.filter((row) => !row.locked && (row.onServer || mayInvite))
  if (rows.length < 2) {
    return mayInvite && players.some((row) => row.locked) ? (
      <p className="mb-4 text-foreground/65">{text({ en: "With Pro, further VectoBeats play in other channels at the same time.", de: "Mit Pro spielen weitere VectoBeats gleichzeitig in anderen Kanälen." })} <Link href="/pricing#pro" className="font-semibold text-primary hover:underline">{text({ en: "Look at Pro", de: "Pro ansehen" })}</Link></p>
    ) : null
  }
  return (
    <ul aria-label={text({ en: "Players on this server", de: "Player auf diesem Server" })} className="mb-4 border-y border-border">
      {rows.map((row) => {
        const channel = state?.channels.find((entry) => entry.id === row.channelId)?.name
        return (
          <li key={row.number} className="flex min-h-12 items-center gap-4 border-b border-border/70 last:border-0">
            {row.onServer ? (
              <button type="button" aria-pressed={row.number === bot} onClick={() => pickBot(row.number)} className={cn("flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left hover:text-primary", row.number === bot && "text-primary")}>
                <Volume2 aria-hidden size={18} className={cn("shrink-0", !channel && "opacity-35")} />
                <span className="min-w-0 truncate font-semibold">{channel ?? row.name}</span>
                <span className="min-w-0 truncate text-foreground/65">
                  {!channel ? text({ en: "free for another channel", de: "frei für einen weiteren Kanal" }) : row.song ? (row.paused ? text({ en: `${row.song}, paused`, de: `${row.song}, pausiert` }) : row.song) : text({ en: "silent", de: "gerade still" })}
                </span>
                {channel && <span className="ml-auto shrink-0 pr-2 text-sm text-foreground/60 max-sm:hidden">{row.name}</span>}
              </button>
            ) : (
              <>
                <span className="min-w-0 flex-1 text-foreground/65">{text({ en: `${row.name} can play in another channel at the same time.`, de: `${row.name} kann gleichzeitig in einem weiteren Kanal spielen.` })}</span>
                <a href={row.invite ?? "#"} target="_blank" rel="noopener noreferrer" className="shrink-0 font-semibold text-primary hover:underline">{text({ en: "Invite", de: "Einladen" })}</a>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Deck({ server, loading }: { server: PanelServer; loading: boolean }) {
  const text = useText()
  const { state, act } = usePlayer()
  const colour = usePlayerColour(state?.nowPlaying)
  const song = state?.nowPlaying ?? null
  const playing = Boolean(song) && !state?.paused
  const label = state?.label ?? "cover"
  const mode = state?.loop ?? "off"
  const loopLabel = { off: text({ en: "Repeat: off", de: "Wiederholen: aus" }), queue: text({ en: "Repeat: queue", de: "Wiederholen: Warteschlange" }), track: text({ en: "Repeat: this song", de: "Wiederholen: dieses Lied" }) }[mode]
  const nextLoop = () => {
    const next = LOOPS[(LOOPS.indexOf(mode) + 1) % LOOPS.length]
    void act("loop", { mode: next }, { guess: { loop: next } })
  }
  const wisher = song && (song.requesterName ?? (/^\d+$/.test(song.requester ?? "") ? null : song.requester))

  return (
    <section aria-label={text({ en: "Now playing", de: "Läuft gerade" })} className="relative rounded-2xl border border-border bg-[#21123a] p-5 sm:p-8">
      {/* The ground takes the colour of the cover, slowly from song to song. */}
      <Ground colour={colour} className="rounded-2xl" />
      <p role="status" className="sr-only">
        {song && (playing ? text({ en: `Playing now: ${song.title}`, de: `Läuft gerade: ${song.title}` }) : text({ en: `Paused: ${song.title}`, de: `Pausiert: ${song.title}` }))}
      </p>
      <div className="relative grid items-center gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <div className="relative mx-auto w-60 sm:w-80 lg:w-full">
          <Deckwork song={song} playing={playing} picture={(shown) => <LabelPicture label={label} song={shown} server={server} />} />
          {!server.team && (
            <span className="absolute bottom-0 right-0">
              <Popover label={text({ en: "Picture on the record", de: "Bild auf der Platte" })} up align="right" buttonClass="flex size-11 items-center justify-center rounded-full border border-foreground/20 bg-[#2a1848] hover:border-primary hover:text-primary disabled:opacity-40" button={<Disc3 size={20} />}>
                {(close) => (
                  <Choices<RecordLabel>
                    value={label}
                    onPick={(value) => {
                      close()
                      void act("label", { value }, { guess: { label: value }, done: text({ en: "Everyone on this server now sees this picture", de: "Dieses Bild sehen jetzt alle auf diesem Server" }) })
                    }}
                    options={(["cover", "logo", "server"] as const).map((value) => ({
                      value,
                      name: { cover: text({ en: "Song cover", de: "Cover des Lieds" }), logo: text({ en: "VectoBeat logo", de: "Logo von VectoBeat" }), server: text({ en: "Server picture", de: "Bild des Servers" }) }[value],
                      picture: <span className="size-9 shrink-0 overflow-hidden rounded-full"><LabelPicture label={value} song={song} server={server} /></span>,
                    }))}
                  />
                )}
              </Popover>
            </span>
          )}
        </div>
        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <ChannelMenu />
            <ListenerMenu />
            <Link href={`/control-panel/party?guild=${server.id}`} className="flex min-h-11 items-center gap-2 font-medium text-foreground/80 hover:text-primary sm:ml-auto">
              <Tv aria-hidden size={18} /> {text({ en: "Party view", de: "Partyansicht" })}
            </Link>
          </div>
          {loading ? (
            <span role="status" className="block space-y-3">
              <span className="sr-only">{text({ en: "Loading", de: "Wird geladen" })}</span>
              <span className="block h-11 w-3/4 rounded-lg bg-foreground/10" />
              <span className="block h-6 w-2/5 rounded-lg bg-foreground/10" />
            </span>
          ) : (
            <>
              <p className="font-display text-balance text-3xl font-extrabold leading-tight [overflow-wrap:anywhere] sm:line-clamp-2 sm:text-5xl">
                {song?.title ?? text({ en: "Nothing playing", de: "Gerade ist Ruhe" })}
                {song && <PlayingBars playing={playing} className="ml-[0.35em]" />}
              </p>
              <p className="mt-2 flex flex-wrap gap-x-5 text-lg text-foreground/75">
                {song ? (
                  <>
                    <span className="truncate">{song.author}</span>
                    {wisher && <span className="text-foreground/60">{text({ en: `requested by ${wisher}`, de: `gewünscht von ${wisher}` })}</span>}
                  </>
                ) : (
                  text({ en: "Search for a song below, then it starts.", de: "Such unten ein Lied, dann geht es los." })
                )}
              </p>
            </>
          )}
          <SeekBar />
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <PauseButton className="btn-flow size-14" size={26} />
            <SkipButton className="border border-foreground/20 hover:border-primary" />
            <button type="button" disabled={(state?.queue.length ?? 0) < 2} title={text({ en: "Shuffle the queue", de: "Warteschlange mischen" })} aria-label={text({ en: "Shuffle the queue", de: "Warteschlange mischen" })} onClick={() => void act("shuffle", undefined, { done: text({ en: "Queue shuffled", de: "Warteschlange gemischt" }) })} className={ROUND}>
              <Shuffle size={20} />
            </button>
            <button type="button" disabled={!state?.connected} title={loopLabel} aria-label={loopLabel} onClick={nextLoop} className={cn(ROUND, mode !== "off" && "border-primary text-primary")}>
              {mode === "track" ? <Repeat1 size={20} /> : <Repeat size={20} />}
            </button>
            <SoundMenu />
            <button type="button" disabled={!song} onClick={() => void act("stop", undefined, { guess: { nowPlaying: null, queue: [], queueLength: 0 }, done: text({ en: "Stopped and queue emptied", de: "Gestoppt und Warteschlange geleert" }) })} className="btn btn-line min-h-12 rounded-full disabled:opacity-35">
              <Square aria-hidden size={16} fill="currentColor" /> {text({ en: "Stop", de: "Stoppen" })}
            </button>
            <VolumeSlider className="min-w-[200px] flex-1 sm:max-w-[300px] xl:ml-3" />
          </div>
        </div>
      </div>
    </section>
  )
}

/** Own part of the page, because the arm moves with the song. */
function Deckwork(props: { song: Track | null; playing: boolean; picture: (_song: Track | null) => ReactNode }) {
  const position = usePosition()
  const record = useOwnRecord()
  return <SpinningRecord {...props} look={record.id === "black" ? undefined : record} progress={props.song?.duration ? position / props.song.duration : 0} />
}

function LabelPicture({ label, song, server }: { label: RecordLabel; song: Track | null; server: PanelServer }) {
  if (label === "server") return <ServerIcon server={server} className="size-full rounded-full text-2xl" />
  if (label === "logo" || !song) return <Image src="/logo.png" alt="" width={120} height={120} className="size-full rounded-full object-cover" />
  return <Cover title={song.title} url={song.artworkUrl} className="size-full rounded-full" />
}

/** Own part of the page, because it moves twice a second. */
function SeekBar() {
  const text = useText()
  const { state, act } = usePlayer()
  const position = usePosition()
  const [seek, setSeek] = useState<number | null>(null)
  const song = state?.nowPlaying
  const shown = song ? (seek ?? position) : 0
  const send = () => seek !== null && void act("seek", { position: seek }, { guess: { position: seek } }).then(() => setSeek(null))
  return (
    <div className="mt-6">
      <input
        type="range"
        min={0}
        max={song?.duration || 1}
        step={1000}
        value={shown}
        disabled={!song}
        aria-label={text({ en: "Position in the song", de: "Stelle im Lied" })}
        aria-valuetext={clock(shown)}
        onChange={(event) => setSeek(Number(event.target.value))}
        onPointerUp={send}
        onKeyUp={send}
        className="slider w-full"
        style={{ "--fill": `${song ? (shown / song.duration) * 100 : 0}%` } as CSSProperties}
      />
      <p className="mt-1.5 flex justify-between text-sm tabular-nums text-foreground/65">
        <span>{clock(shown)}</span>
        <span>{clock(song?.duration ?? 0)}</span>
      </p>
    </div>
  )
}

function ChannelMenu() {
  const text = useText()
  const { state, loading, act } = usePlayer()
  const here = state?.channels.find((channel) => channel.id === state.channelId)
  if (loading) return <span aria-hidden className="h-11 w-44 rounded-full bg-foreground/10" />
  if (!here) return <p className="flex min-h-11 items-center text-foreground/65">{text({ en: "The bot is not in a voice channel", de: "Der Bot ist in keinem Sprachkanal" })}</p>
  const people = (count: number) => (count === 0 ? text({ en: "empty", de: "leer" }) : count === 1 ? text({ en: "1 person", de: "1 Person" }) : text({ en: `${count} people`, de: `${count} Leute` }))
  return (
    <Popover
      label={text({ en: `Voice channel ${here.name}, change`, de: `Sprachkanal ${here.name}, wechseln` })}
      title={false}
      buttonClass="flex min-h-11 max-w-full items-center gap-2.5 rounded-full border border-foreground/20 px-4 font-medium hover:border-primary hover:text-primary"
      button={<><Volume2 aria-hidden size={18} className="shrink-0" /> <span className="truncate">{here.name}</span> <ChevronDown aria-hidden size={17} className="shrink-0" /></>}
    >
      {(close) => (
        <Choices
          value={here.id}
          onPick={(channelId) => {
            close()
            const name = state?.channels.find((channel) => channel.id === channelId)?.name
            if (channelId !== here.id) void act("channel", { channelId }, { done: text({ en: `The bot moves to “${name}”`, de: `Der Bot zieht um nach „${name}“` }) })
          }}
          options={(state?.channels ?? []).map((channel) => ({ value: channel.id, name: channel.name, note: people(channel.listeners) }))}
        />
      )}
    </Popover>
  )
}

function ListenerMenu() {
  const text = useText()
  const { state } = usePlayer()
  const people = state?.listeners ?? []
  if (!state?.connected) return null
  if (!people.length) return <p className="text-foreground/65">{state.listeners ? text({ en: "Nobody is listening", de: "Niemand hört zu" }) : null}</p>
  const label = people.length === 1 ? text({ en: "1 person is listening", de: "1 Person hört zu" }) : text({ en: `${people.length} people are listening`, de: `${people.length} Leute hören zu` })
  return (
    <Popover label={label} buttonClass="flex min-h-11 items-center gap-3 rounded-full pr-2 text-foreground/75 hover:text-foreground" named button={<><Faces people={people} /> <span className="max-sm:sr-only">{label}</span></>}>
      {() => (
        <>
          <p className="px-3 pb-1 pt-2 text-sm text-foreground/60">{label}</p>
          <ul>
            {people.map((person) => (
              <li key={person.id} className="flex items-center gap-3 px-3 py-1.5">
                <Face person={person} /> <span className="truncate font-medium">{person.name ?? text({ en: "Name unknown", de: "Name unbekannt" })}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Popover>
  )
}

function SoundMenu() {
  const text = useText()
  const { state, act } = usePlayer()
  const sound = state?.sound ?? "off"
  const options: Array<Choice<Sound>> = [
    { value: "off", name: text({ en: "Off", de: "Aus" }), note: text({ en: "The way it was recorded", de: "So wie es aufgenommen wurde" }) },
    { value: "bass", name: text({ en: "More bass", de: "Mehr Bass" }), note: text({ en: "For parties and small speakers", de: "Für Partys und kleine Boxen" }) },
    { value: "voice", name: text({ en: "Clear voices", de: "Klare Stimmen" }), note: text({ en: "Singing and podcasts stand out", de: "Gesang und Podcasts treten hervor" }) },
    { value: "night", name: text({ en: "Night", de: "Nacht" }), note: text({ en: "Less bass, softer highs", de: "Weniger Bass, weichere Höhen" }) },
  ]
  const name = options.find((option) => option.value === sound)?.name
  const label = text({ en: `Sound: ${name}`, de: `Klang: ${name}` })
  return (
    <Popover label={label} up disabled={!state?.connected} buttonClass={cn(ROUND, sound !== "off" && "border-primary text-primary")} button={<SlidersHorizontal size={20} />}>
      {(close) => (
        <Choices
          value={sound}
          options={options}
          onPick={(mode) => {
            close()
            void act("sound", { mode }, { guess: { sound: mode }, done: mode === "off" ? text({ en: "Sound is back to normal", de: "Klang ist wieder normal" }) : text({ en: "Sound changed. You hear it in a few seconds.", de: "Klang geändert. In ein paar Sekunden hörst du es." }) })
          }}
        />
      )}
    </Popover>
  )
}

function Queue({ search, loading }: { search: React.RefObject<HTMLInputElement | null>; loading: boolean }) {
  const text = useText()
  const { state, act } = usePlayer()
  /** Read out by screen readers after sorting and removing. */
  const [note, setNote] = useState("")
  const queue = state?.queue ?? []
  const total = queue.reduce((sum, track) => sum + track.duration, 0)

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= queue.length) return
    const next = [...queue]
    next.splice(to, 0, next.splice(from, 1)[0])
    const place = text({ en: `${next[to].title}: now number ${to + 1} of ${next.length}`, de: `${next[to].title}: jetzt Platz ${to + 1} von ${next.length}` })
    setNote(place)
    void act("move", { from, to, title: queue[from].title }, { guess: { queue: next } })
  }
  const { list, start, mark } = useSort<HTMLOListElement>(move)
  /** Moving or removing a row takes the button away from under the focus, so it is put back by hand. */
  const refocus = (index: number, ...parts: string[]) =>
    window.setTimeout(() => {
      const found = parts.map((part) => list.current?.querySelector<HTMLElement>(`[data-row="${index}"] button[data-part="${part}"]:not(:disabled), [data-row="${index}"] [data-part="${part}"] button`)).find((button) => button?.getClientRects().length)
      ;(found ?? search.current)?.focus()
    })
  const step = (from: number, to: number) => {
    move(from, to)
    refocus(to, ...(to > from ? ["down", "up"] : ["up", "down"]), "more")
  }
  const remove = (index: number) => {
    const { title } = queue[index]
    void act("remove", { index, title }, { guess: { queue: queue.filter((_, k) => k !== index), queueLength: Math.max(0, (state?.queueLength ?? 1) - 1) }, done: text({ en: `“${title}” removed`, de: `„${title}“ entfernt` }) })
    refocus(Math.min(index, queue.length - 2), "remove", "more")
  }
  const count = state?.queueLength ?? 0

  return (
    <Block
      className="mt-5"
      title={text({ en: "Up next", de: "Als Nächstes" })}
      note={queue.length ? text({ en: `${count === 1 ? "1 song" : `${count} songs`}, ${clock(total)}`, de: `${count === 1 ? "1 Lied" : `${count} Lieder`}, ${clock(total)}` }) : undefined}
      actions={
        queue.length > 0 && (
          <button type="button" onClick={() => void act("clear", undefined, { guess: { queue: [], queueLength: 0 }, done: text({ en: "Queue emptied", de: "Warteschlange geleert" }) })} className="btn btn-sm btn-line">
            <Trash2 size={15} /> {text({ en: "Empty", de: "Leeren" })}
          </button>
        )
      }
    >
      <p role="status" className="sr-only">
        {note}
      </p>
      {loading ? (
        <div aria-hidden className="space-y-3">
          {[1, 2, 3].map((row) => (
            <span key={row} className="flex items-center gap-3"><span className="size-11 rounded-md bg-foreground/8" /><span className="h-5 flex-1 rounded bg-foreground/8" /></span>
          ))}
        </div>
      ) : queue.length === 0 ? (
        <Empty title={text({ en: "No songs yet", de: "Noch keine Lieder" })}>{text({ en: "New songs land here, whether they come from Discord or from this page.", de: "Neue Lieder landen hier, egal ob sie aus Discord oder von dieser Seite kommen." })}</Empty>
      ) : (
        <ol ref={list} className="@container -mx-2">
          {queue.map((track, i) => {
            const wisher = track.requesterName ?? (/^\d+$/.test(track.requester ?? "") ? null : track.requester)
            return (
              <li key={`${track.title}-${i}`} data-row={i} onPointerDown={start} className={cn("group/row flex items-center gap-2.5 rounded-lg px-1 py-1.5 transition-colors hover:bg-foreground/5 sm:gap-3 sm:px-2", mark(i))}>
                <span data-handle className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-foreground/45 active:cursor-grabbing"><GripVertical aria-hidden size={18} /></span>
                <Cover title={track.title} url={track.artworkUrl} className="pointer-events-none size-11" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{track.title}</span>
                  <span className="flex gap-3 text-sm text-foreground/65">
                    <span className="truncate">{track.author}</span>
                    {wisher && <span className="truncate text-foreground/55 @max-xl:hidden">{text({ en: `from ${wisher}`, de: `von ${wisher}` })}</span>}
                  </span>
                </span>
                <span className="hidden text-sm tabular-nums text-foreground/60 @md:block">{clock(track.duration)}</span>
                <span className="flex shrink-0 items-center">
                  <span className="hidden @xl:contents">
                    <button type="button" disabled={i === 0} data-part="up" onClick={() => step(i, i - 1)} aria-label={text({ en: `Move ${track.title} up`, de: `${track.title} nach oben` })} className="p-2 text-foreground/55 hover:text-foreground disabled:opacity-25">
                      <ArrowUp size={17} />
                    </button>
                    <button type="button" disabled={i === queue.length - 1} data-part="down" onClick={() => step(i, i + 1)} aria-label={text({ en: `Move ${track.title} down`, de: `${track.title} nach unten` })} className="p-2 text-foreground/55 hover:text-foreground disabled:opacity-25">
                      <ArrowDown size={17} />
                    </button>
                    <button type="button" data-part="remove" onClick={() => remove(i)} aria-label={text({ en: `Remove ${track.title}`, de: `${track.title} entfernen` })} className="p-2 text-foreground/55 hover:text-red-400">
                      <X size={18} />
                    </button>
                  </span>
                  <span data-part="more" className="contents">
                    <Popover label={text({ en: `More for ${track.title}`, de: `Mehr zu ${track.title}` })} title={false} align="right" buttonClass="flex size-11 items-center justify-center rounded-lg text-foreground/60 hover:text-foreground sm:size-9" button={<EllipsisVertical size={18} />}>
                      {(close) => (
                        <Choices
                          value={null}
                          onPick={(what: "next" | "up" | "down" | "remove") => {
                            close()
                            if (what === "remove") remove(i)
                            else move(i, what === "next" ? 0 : what === "up" ? i - 1 : i + 1)
                          }}
                          options={[
                            { value: "next", name: text({ en: "Play next", de: "Als Nächstes spielen" }), picture: <ListStart aria-hidden size={19} />, disabled: i === 0 },
                            { value: "up", name: text({ en: "One up", de: "Eins nach oben" }), picture: <ArrowUp aria-hidden size={19} />, disabled: i === 0 },
                            { value: "down", name: text({ en: "One down", de: "Eins nach unten" }), picture: <ArrowDown aria-hidden size={19} />, disabled: i === queue.length - 1 },
                            { value: "remove", name: text({ en: "Remove", de: "Entfernen" }), picture: <X aria-hidden size={19} /> },
                          ]}
                        />
                      )}
                    </Popover>
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Block>
  )
}
