"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { Coffee, Focus, Gamepad2, PartyPopper, type LucideIcon } from "lucide-react"
import { BlogNote } from "./blog-note"
import { BotAway } from "./bot-away"
import { Ground } from "./ground"
import { Cover } from "./cover"
import { usePlayerColour } from "./cover-colour"
import { groupEvenings, type Evening } from "./evenings"
import { soundSeenKey } from "./panel-room"
import { LaunchGift } from "./launch-gift"
import { usePlayer } from "./player-context"
import type { PanelServer } from "./server-switch"
import { SongSearch } from "./song-search"
import { AccessNote } from "./support-access"
import { Faces, PauseButton, Progress, SkipButton, Times } from "./transport"
import { useMusicList, type Track } from "./use-music"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { MOODS, type MoodId } from "@/lib/welcome"

const EVENINGS = 5
const MOOD_LOOK: Record<MoodId, { Icon: LucideIcon; colour: string }> = {
  party: { Icon: PartyPopper, colour: "#ff8a1e" },
  focus: { Icon: Focus, colour: "#ffc48a" },
  chill: { Icon: Coffee, colour: "#a874ff" },
  gaming: { Icon: Gamepad2, colour: "#ff6b3d" },
}

/** First page of a server: what is on, one tap to music, what is still to do, the last evenings. */
export function StartView({ server, onOpen }: { server: PanelServer; onOpen: (_view: string) => void }) {
  const { state, loading, away } = usePlayer()
  const song = state?.nowPlaying
  const { value: history, loading: historyLoading } = useMusicList<Track[]>(server.id, "history")
  const evenings = groupEvenings(history ?? [], EVENINGS)

  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold sm:text-4xl">{server.name}</h1>
      <BotAway />
      {/* The music comes first, everything we would like to say comes after it. */}
      <fieldset hidden={!loading && !state} disabled={away} className={cn("min-w-0", away && "opacity-60 grayscale")}>
        {loading ? <NowLoading /> : song ? <Now onOpen={() => onOpen("player")} /> : null}
        <Moods first={!loading && !song} />
        <div className="mt-4 lg:max-w-2xl"><SongSearch /></div>
      </fieldset>
      <div className="mt-8 empty:hidden">
        <BlogNote />
        {!server.team && <AccessNote guildId={server.id} onOpen={() => onOpen("help")} />}
        {!server.team && <LaunchGift guildId={server.id} />}
      </div>
      <div className="mt-14 grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <ToDo server={server} history={history} ready={!loading && !historyLoading && !away} onOpen={onOpen} />
        <LastEvenings evenings={evenings} loading={historyLoading} onOpen={() => onOpen("history")} />
      </div>
    </>
  )
}

function NowLoading() {
  const text = useText()
  return (
    <div role="status" className="flex items-center gap-6 rounded-2xl border border-border bg-[#21123a] p-5 sm:p-7">
      <span className="sr-only">{text({ en: "Loading", de: "Wird geladen" })}</span>
      <span className="size-20 shrink-0 rounded-xl bg-foreground/10 sm:size-32" />
      <span className="flex-1 space-y-3">
        <span className="block h-9 w-3/5 rounded-lg bg-foreground/10" />
        <span className="block h-5 w-2/5 rounded bg-foreground/10" />
      </span>
    </div>
  )
}

function Now({ onOpen }: { onOpen: () => void }) {
  const text = useText()
  const { state } = usePlayer()
  const song = state?.nowPlaying ?? null
  const colour = usePlayerColour(song)
  const channel = state?.channels.find((entry) => entry.id === state.channelId)
  const people = state?.listeners ?? []
  if (!song) return null
  return (
    <section aria-label={text({ en: "Now playing", de: "Läuft gerade" })} className="relative overflow-hidden rounded-2xl border border-border bg-[#21123a] p-5 sm:p-7">
      <Ground colour={colour} />
      <div className="relative flex items-center gap-4 sm:gap-7">
        <Cover title={song.title} url={song.artworkUrl} className="size-20 rounded-xl sm:size-32" />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className="block max-w-full text-left hover:text-primary">
            <span className="font-display line-clamp-2 text-2xl font-extrabold leading-tight sm:text-4xl">{song.title}</span>
            <span className="sr-only">{text({ en: "Open the player", de: "Player öffnen" })}</span>
          </button>
          <p className="mt-1 truncate text-foreground/70 sm:text-lg">{song.author}</p>
          {channel && (
            <p className="mt-3 hidden items-center gap-3 text-foreground/70 sm:flex">
              {people.length > 0 && <Faces people={people} />}
              {state?.paused ? text({ en: `Paused in ${channel.name}`, de: `Pausiert in ${channel.name}` }) : text({ en: `Playing in ${channel.name}`, de: `Läuft in ${channel.name}` })}
            </p>
          )}
        </div>
        <span className="hidden shrink-0 items-center gap-2 sm:flex">
          <PauseButton className="btn-flow size-16" size={28} />
          <SkipButton className="border border-foreground/20 hover:border-primary" />
        </span>
      </div>
      <div className="relative mt-5 flex items-center gap-4">
        <span className="min-w-0 flex-1">
          <Progress className="h-1.5" />
          <span className="mt-1.5 block"><Times /></span>
        </span>
        <span className="flex items-center gap-1 sm:hidden">
          <PauseButton className="btn-flow size-14" size={24} />
          <SkipButton />
        </span>
      </div>
    </section>
  )
}

/** One tap: the bot joins and plays. The biggest thing on the page as long as it is quiet. */
function Moods({ first }: { first: boolean }) {
  const text = useText()
  const { act, state } = usePlayer()
  const [starting, setStarting] = useState<MoodId | null>(null)
  const start = async (mood: MoodId) => {
    setStarting(mood)
    const waits = Boolean(state?.nowPlaying)
    await act<{ added: number }>("mood", { mood }, { done: ({ added }) => (waits ? text({ en: `${added} songs added to the queue`, de: `${added} Lieder in der Warteschlange` }) : text({ en: `Music is playing. ${added} songs are ready.`, de: `Die Musik läuft. ${added} Lieder stehen bereit.` })) })
    setStarting(null)
  }
  return (
    <section aria-labelledby="moods" className={cn(!first && "mt-9", first && "relative overflow-hidden rounded-2xl bg-[#21123a] p-5 sm:p-9")}>
      {first && <Image src="/3d/record-04.webp" alt="" width={420} height={420} className="absolute -right-24 -top-28 opacity-80 max-xl:hidden" priority />}
      <div className="relative">
        <h2 id="moods" className={cn(first ? "max-w-[14ch] text-3xl font-extrabold sm:text-5xl" : "font-sans text-lg font-semibold tracking-normal")}>{first ? text({ en: "What kind of evening is it?", de: "Was wird das für ein Abend?" }) : text({ en: "Something different?", de: "Lust auf etwas anderes?" })}</h2>
        {first && <p className="mt-3 max-w-[44ch] text-lg text-foreground/70">{text({ en: "One tap and the bot joins and plays.", de: "Ein Tipp, und der Bot kommt dazu und spielt." })}</p>}
        <div className={cn("grid grid-cols-2 gap-2.5 lg:grid-cols-4", first ? "mt-7 sm:gap-3" : "mt-3")}>
          {MOODS.map(({ id, name, note }) => {
            const { Icon, colour } = MOOD_LOOK[id]
            return (
              <button key={id} type="button" disabled={starting !== null} aria-busy={starting === id} onClick={() => void start(id)} style={{ "--mood": colour } as React.CSSProperties} className={cn("group rounded-xl border border-border bg-[#2b1459]/60 text-left backdrop-blur-sm transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-[#3b1d78] active:scale-[0.98] disabled:opacity-60", first ? "flex flex-col items-start p-4 sm:p-5" : "flex min-h-14 items-center gap-3 px-4 py-2.5")}>
                <Icon aria-hidden size={first ? 30 : 22} className={cn("shrink-0 text-(--mood)", starting === id && "animate-pulse")} />
                <span className={cn("block font-semibold", first && "mt-4 text-lg sm:text-xl")}>{starting === id ? text({ en: "Starting …", de: "Geht los …" }) : text(name)}</span>
                {first && <span className="mt-1 block text-base leading-snug text-foreground/70 max-sm:hidden">{text(note)}</span>}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** Only what is really open. Without anything open there is nothing here. */
function ToDo({ server, history, ready, onOpen }: { server: PanelServer; history: Track[] | null; ready: boolean; onOpen: (_view: string) => void }) {
  const text = useText()
  const { state } = usePlayer()
  const { value: dj } = useMusicList<{ selected: string[] }>(server.id, "dj")
  const [soundSeen, setSoundSeen] = useState(true)
  useEffect(() => {
    try {
      setSoundSeen(window.localStorage.getItem(soundSeenKey(server.id)) === "1")
    } catch {
      // Storage blocked: better no step than one that never goes away.
    }
  }, [server.id])
  if (!ready || !history || !dj) return null

  const steps = [
    { open: !state?.nowPlaying && !history.length, title: text({ en: "Play the first song", de: "Erstes Lied spielen" }), body: text({ en: "Tap a mood above, or type /play in Discord.", de: "Tipp oben auf eine Stimmung oder schreib /play in Discord." }), view: "player" },
    { open: !dj.selected.length && !server.team, title: text({ en: "Choose a DJ role", de: "DJ-Rolle festlegen" }), body: text({ en: "Then not everyone can skip.", de: "Dann kann nicht jeder überspringen." }), view: "dj" },
    { open: !state?.volumeChosen && !soundSeen && !server.team, title: text({ en: "Set the volume", de: "Lautstärke einstellen" }), body: text({ en: "The level the bot always starts with.", de: "So laut startet der Bot jedes Mal." }), view: "sound" },
    { open: !history.length && !server.team, title: text({ en: "Move in from another bot", de: "Von einem anderen Bot umziehen" }), body: text({ en: "Bring playlists and habits along.", de: "Playlists und Gewohnheiten mitnehmen." }), view: "move" },
  ].filter((step) => step.open)
  const waiting = state?.nowPlaying && state.queueLength === 0 && state.loop === "off"
  if (!steps.length && !waiting) return null
  return (
    <section>
      <h2 className="font-sans text-lg font-semibold tracking-normal">{text({ en: "Still to do", de: "Noch zu tun" })}</h2>
      <ul className="mt-3 border-t border-border">
        {[...(waiting ? [{ title: text({ en: "This is the last song", de: "Das ist das letzte Lied" }), body: text({ en: "After it the queue is empty.", de: "Danach ist die Warteschlange leer." }), view: "player" }] : []), ...steps].map((step) => (
          <li key={step.title} className="border-b border-border">
            <button type="button" onClick={() => onOpen(step.view)} className="group block w-full py-3.5 text-left">
              <span className="block font-semibold group-hover:text-primary">{step.title}</span>
              <span className="block text-base text-foreground/65">{step.body}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** When each evening began and ended, on one common line from the earliest to the latest hour. */
function LastEvenings({ evenings, loading, onOpen }: { evenings: Evening[]; loading: boolean; onOpen: () => void }) {
  const text = useText()
  const locale = useLocale()
  if (!loading && !evenings.length) return null
  const start = Math.floor(Math.min(...evenings.map((evening) => evening.from)))
  const end = Math.ceil(Math.max(...evenings.map((evening) => evening.to)))
  const share = (hour: number) => ((hour - start) / Math.max(1, end - start)) * 100
  const at = (day: Date, hour: number) => new Date(day.getTime() + hour * 3_600_000).toLocaleTimeString(locale, { timeStyle: "short" })
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-sans text-lg font-semibold tracking-normal">{text({ en: "The last evenings", de: "Die letzten Abende" })}</h2>
        <button type="button" onClick={onOpen} className="min-h-6 font-medium text-primary hover:underline">{text({ en: "Whole history", de: "Ganzer Verlauf" })}</button>
      </div>
      {loading ? (
        <div aria-hidden className="mt-4 space-y-5">{[1, 2, 3].map((row) => <span key={row} className="block h-10 rounded-lg bg-foreground/8" />)}</div>
      ) : (
        <ol className="mt-3">
          {evenings.map((evening) => (
            <li key={evening.day.getTime()} className="py-3">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-semibold">{evening.day.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}</span>
                <span className="text-sm tabular-nums text-foreground/65">{text({ en: `${at(evening.day, evening.from)} to ${at(evening.day, evening.to)}`, de: `${at(evening.day, evening.from)} bis ${at(evening.day, evening.to)}` })}</span>
              </p>
              <span aria-hidden className="relative mt-2 block h-2 rounded-full bg-foreground/8">
                <span className="absolute inset-y-0 min-w-2 rounded-full bg-primary" style={{ left: `${share(evening.from)}%`, width: `${share(evening.to) - share(evening.from)}%` }} />
              </span>
              <p className="mt-2 text-base text-foreground/65">
                {evening.songs === 1 ? text({ en: "1 song", de: "1 Lied" }) : text({ en: `${evening.songs} songs`, de: `${evening.songs} Lieder` })}
                {evening.most && text({ en: `, most of them from ${evening.most}`, de: `, die meisten von ${evening.most}` })}
                {text({ en: `. It began with “${evening.first.title}”.`, de: `. Los ging es mit „${evening.first.title}“.` })}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
