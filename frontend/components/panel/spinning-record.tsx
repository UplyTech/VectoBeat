"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Image from "next/image"
import { keyOf } from "./use-music"
import type { Track } from "./use-music"
import { calm } from "@/lib/motion"
import { cn } from "@/lib/utils"

/** The arm lifts, the old record leaves, the new one arrives, the arm comes down again. In milliseconds, as in app/globals.css. */
const CHANGE = 900
/** Degrees from the rest to the first groove, and from there to the last one. */
const FIRST_GROOVE = 21.5
const GROOVES = 13

/**
 * A record under a tonearm. It turns while music plays; when the song changes, the old record flies out
 * to the left and the next one comes in from the right. `picture` draws what is on its label.
 */
export function SpinningRecord({ song, playing, progress, picture, look, className }: { song: Track | null; playing: boolean; /** 0 to 1 */ progress: number; /** Colours of a record that was won. Without them it is black. */ look?: Look; picture: (_song: Track | null) => ReactNode; className?: string }) {
  const key = keyOf(song)
  const [shown, setShown] = useState(song)
  const [leaving, setLeaving] = useState<{ song: Track | null } | null>(null)
  const shownKey = keyOf(shown)
  const before = useRef(song)

  useEffect(() => {
    // The same song may bring its picture later on.
    if (key === shownKey) return void (before.current = song)
    const old = before.current
    before.current = song
    setShown(song)
    if (calm() || !old) return
    setLeaving({ song: old })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only another song counts
  }, [key, shownKey])
  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(() => setLeaving(null), CHANGE)
    return () => window.clearTimeout(timer)
  }, [leaving])

  const down = playing && !leaving
  const now = key === shownKey ? song : shown
  return (
    // As wide as record and arm together; the record itself is square and stands on the left.
    <div aria-hidden className={cn("relative aspect-[776/566]", className)}>
      {leaving && <Disc key={`out-${keyOf(leaving.song)}`} picture={picture(leaving.song)} turning={false} look={look} className="disc-out" />}
      <Disc key={shownKey} picture={picture(now)} turning={down} look={look} className={leaving ? "disc-in" : undefined} />
      <div className="absolute inset-0 transition-transform duration-500 ease-in-out" style={{ transformOrigin: "90.5% 17.5%", transform: `rotate(${down ? FIRST_GROOVE + GROOVES * Math.min(1, Math.max(0, progress)) : 0}deg)` }}>
        <Image src="/3d/tonearm.webp" alt="" fill sizes="480px" className="object-contain" />
      </div>
    </div>
  )
}

type Look = { disc: string; groove: string }

function Disc({ picture, turning, look, className }: { picture: ReactNode; turning: boolean; look?: Look; className?: string }) {
  return (
    <div className={cn("absolute inset-y-0 left-0 aspect-square", className)}>
      <Image src="/3d/platter.webp" alt="" fill sizes="480px" className="object-contain" priority />
      {look && (
        // Laid over the black platter as light, so that its shine and its grooves stay.
        <span className="absolute inset-[1.5%] rounded-full mix-blend-screen" style={{ background: `repeating-radial-gradient(circle, transparent 0 3px, ${look.groove}30 3px 4px), radial-gradient(circle, transparent 24%, ${look.disc} 24.5%)` }} />
      )}
      {/* Light and shine stand still, as they do in a room. Label and scratches turn. */}
      <div className="record-spin absolute inset-0" style={{ animationPlayState: turning ? "running" : "paused" }}>
        <svg viewBox="0 0 566 566" className="absolute inset-0 size-full">
          {[166, 190, 214, 240].map((r, i) => (
            <circle key={r} cx="283" cy="283" r={r} fill="none" stroke="#fff" strokeOpacity={i % 2 ? 0.2 : 0.12} strokeWidth="1.5" strokeDasharray={`${r * (1.1 + i * 0.5)} ${r * 0.9}`} transform={`rotate(${i * 80} 283 283)`} />
          ))}
        </svg>
        <div className="absolute left-1/2 top-1/2 size-[47.5%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[#1b0b30]">{picture}</div>
        <span className="absolute left-1/2 top-1/2 size-[2.6%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f5e6d8] ring-2 ring-black/50" />
      </div>
    </div>
  )
}

/** Four bars that move while a song plays. The panel does not hear the music, so they show that it runs, not how loud it is. */
export function PlayingBars({ playing, className }: { playing: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex h-[0.8em] w-[0.9em] shrink-0 items-end gap-[9%]", className)}>
      {[1.1, 0.7, 0.9, 1.3].map((seconds, i) => (
        <span key={i} className="level-bar h-full flex-1 rounded-[1px] bg-primary" style={{ animationDuration: `${seconds}s`, animationDelay: `${-i * 0.31}s`, animationPlayState: playing ? "running" : "paused" }} />
      ))}
    </span>
  )
}
