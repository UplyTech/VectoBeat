"use client"

/** The song that is playing. */
import Link from "next/link"
import { Disc3, Repeat, Repeat1, Shuffle, Square, Tv } from "lucide-react"
import { usePlayerColour } from "../cover-colour"
import { Ground } from "../ground"
import { PlayingBars } from "../spinning-record"
import { usePlayer } from "../player-context"
import { Choices, Popover } from "../popover"
import type { PanelServer } from "../server-switch"
import { PauseButton, SkipButton, VolumeSlider } from "../transport"
import type { RecordLabel } from "../use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { LOOPS, ROUND } from "./modes"
import { Deckwork, LabelPicture } from "./label-picture"
import { ChannelMenu, ListenerMenu, SoundMenu } from "./menus"
import { SeekBar } from "./seek-bar"

export function Deck({ server, loading }: { server: PanelServer; loading: boolean }) {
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
