"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play, SkipForward, Volume2 } from "lucide-react"
import { usePlayer, usePosition } from "./player-context"
import { clock, type Listener } from "./use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Pause and skip in one hook, for the player, the overview, the bar at the bottom and the keyboard. */
export function useTransport() {
  const text = useText()
  const { state, away, act } = usePlayer()
  const song = state?.nowPlaying ?? null
  return {
    song,
    playing: Boolean(song) && !state?.paused && !away,
    toggle: () => song && void act(state?.paused ? "resume" : "pause", undefined, { guess: { paused: !state?.paused } }),
    skip: () => song && void act("skip", undefined, { done: text({ en: "Skipped", de: "Übersprungen" }) }),
  }
}

export function PauseButton({ className, size = 22 }: { className?: string; size?: number }) {
  const text = useText()
  const { song, playing, toggle } = useTransport()
  const label = playing ? text({ en: "Pause", de: "Pause" }) : text({ en: "Play", de: "Abspielen" })
  return (
    <button type="button" disabled={!song} onClick={toggle} title={label} aria-label={label} className={cn("flex size-12 shrink-0 items-center justify-center rounded-full disabled:opacity-40", className)}>
      {playing ? <Pause size={size} fill="currentColor" /> : <Play size={size} fill="currentColor" className="ml-0.5" />}
    </button>
  )
}

export function SkipButton({ className, size = 20 }: { className?: string; size?: number }) {
  const text = useText()
  const { song, skip } = useTransport()
  const label = text({ en: "Skip", de: "Überspringen" })
  return (
    <button type="button" disabled={!song} onClick={skip} title={label} aria-label={label} className={cn("flex size-12 shrink-0 items-center justify-center rounded-full transition-colors hover:text-primary disabled:opacity-40", className)}>
      <SkipForward size={size} />
    </button>
  )
}

/** Thin line that shows how far the song is. */
export function Progress({ className }: { className?: string }) {
  const { state } = usePlayer()
  const position = usePosition()
  const duration = state?.nowPlaying?.duration || 1
  return (
    <span aria-hidden className={cn("block h-1 overflow-hidden rounded-full bg-foreground/15", className)}>
      <span className="block h-full rounded-full bg-linear-to-r from-(--slider-from,#ff8a1e) to-(--slider-to,#a874ff)" style={{ width: `${Math.min(100, (position / duration) * 100)}%` }} />
    </span>
  )
}

export function Times() {
  const { state } = usePlayer()
  const position = usePosition()
  return (
    <span className="flex justify-between text-sm tabular-nums text-foreground/65">
      <span>{clock(position)}</span>
      <span>{clock(state?.nowPlaying?.duration ?? 0)}</span>
    </span>
  )
}

/** Moves with the finger, tells the bot when it is let go. */
export function VolumeSlider({ className, showNumber = true }: { className?: string; showNumber?: boolean }) {
  const text = useText()
  const { state, act } = usePlayer()
  const [volume, setVolume] = useState<number | null>(null)
  const sent = useRef(0)
  const shown = volume ?? state?.volume ?? 100
  // Arrow keys send many small steps, so the last one counts.
  useEffect(() => {
    if (volume === null) return
    const timer = window.setTimeout(() => {
      const own = ++sent.current
      void act("volume", { value: volume }, { guess: { volume } }).then(() => own === sent.current && setVolume(null))
    }, 250)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new value may send again
  }, [volume])
  return (
    <label className={cn("flex items-center gap-3", className)}>
      <Volume2 aria-hidden size={20} className="shrink-0 text-foreground/60" />
      <span className="sr-only">{text({ en: "Volume", de: "Lautstärke" })}</span>
      <input type="range" min={0} max={200} step={5} disabled={!state?.connected} value={shown} aria-valuetext={`${shown} %`} onChange={(event) => setVolume(Number(event.target.value))} className="slider w-full min-w-0" style={{ "--fill": `${shown / 2}%` } as React.CSSProperties} />
      {showNumber && <span className="w-14 shrink-0 text-right text-sm tabular-nums text-foreground/70">{shown} %</span>}
    </label>
  )
}

export function Face({ person, className }: { person: Listener; className?: string }) {
  if (person.avatar) {
    // eslint-disable-next-line @next/next/no-img-element -- Discord avatar
    return <img src={person.avatar} alt="" className={cn("size-9 shrink-0 rounded-full bg-secondary object-cover", className)} />
  }
  return (
    <span aria-hidden className={cn("flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-white", className)}>
      {(person.name ?? "?")[0].toUpperCase()}
    </span>
  )
}

/** Faces next to each other, and how many more there are. */
export function Faces({ people, max = 5 }: { people: Listener[]; max?: number }) {
  return (
    <span className="flex -space-x-2.5">
      {people.slice(0, max).map((person) => (
        <Face key={person.id} person={person} className="ring-2 ring-[#21123a]" />
      ))}
      {people.length > max && <span className="flex size-9 items-center justify-center rounded-full bg-[#3d2960] text-sm font-semibold ring-2 ring-[#21123a]">+{people.length - max}</span>}
    </span>
  )
}
