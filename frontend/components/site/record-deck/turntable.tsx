"use client"

/** The record that can be moved by hand. */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import Image from "next/image"
import { useSeason } from "@/lib/hooks/useSeason"
import { calm } from "@/lib/motion"
import { labelOf } from "@/lib/season-words"
import { deck } from "@/lib/sound/deck"
import { degreesAt, inLoop, secondsOf, turnBetween } from "@/lib/sound/spin"
import { loopSeconds, type TuneId } from "@/lib/sound/tunes"
import { useDeck } from "@/lib/sound/use-deck"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { clock } from "./sleeve-art"

export const START: TuneId = "rooftop"
const NUDGE = 0.3

export function Turntable({ className }: { className?: string }) {
  const text = useText()
  const { tune, playing, held } = useDeck()
  const disc = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const arm = useRef<HTMLDivElement>(null)
  const last = useRef<number | null>(null)
  const [second, setSecond] = useState(0)
  const loop = tune ? loopSeconds(tune) : 1
  const season = useSeason()

  useEffect(() => {
    if (!tune) return
    let raf = 0
    let lean = 0
    let shown = -1
    const tick = () => {
      raf = window.requestAnimationFrame(tick)
      const now = deck.now()
      const place = inLoop(now, loop)
      // The hand always moves the record. By itself it only turns for people who like motion.
      if (label.current && (!calm() || last.current !== null)) label.current.style.transform = `rotate(${degreesAt(now)}deg)`
      const wanted = 21.5 + (place / loop) * 9
      lean += ((deck.get().playing || last.current !== null ? wanted : 0) - lean) * 0.09
      if (arm.current) arm.current.style.transform = `rotate(${lean}deg)`
      if (Math.floor(place) !== shown) setSecond((shown = Math.floor(place)))
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [tune, loop])

  const angleOf = (event: PointerEvent) => {
    const box = disc.current!.getBoundingClientRect()
    return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2)
  }
  const down = (event: PointerEvent) => {
    if (event.button) return
    event.currentTarget.setPointerCapture(event.pointerId)
    last.current = angleOf(event)
    if (!tune) void deck.play(START)
    else deck.move(0)
  }
  const move = (event: PointerEvent) => {
    if (last.current === null) return
    const now = angleOf(event)
    deck.move(secondsOf(turnBetween(last.current, now)))
    last.current = now
  }
  const up = () => {
    if (last.current === null) return
    last.current = null
    deck.letGo()
    deck.wake()
  }
  const nudge = useRef(0)
  const key = (event: KeyboardEvent) => {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      if (!tune) void deck.play(START)
      else if (playing) deck.pause()
      else deck.resume()
    } else if (way) {
      event.preventDefault()
      if (!tune) return void deck.play(START)
      deck.move(way * NUDGE)
      window.clearTimeout(nudge.current)
      nudge.current = window.setTimeout(() => deck.letGo(), 160)
    }
  }

  return (
    <div className={cn("relative aspect-[1000/733] select-none", className)}>
      <Image src="/3d/turntable-body.webp" alt="" fill sizes="(min-width: 1024px) 620px, 96vw" className="pointer-events-none object-contain" />
      <div
        ref={disc}
        role="slider"
        tabIndex={0}
        aria-label={text({ en: "Record. Turn it with the arrow keys, start and stop it with the space bar.", de: "Schallplatte. Mit den Pfeiltasten drehen, mit der Leertaste starten und anhalten." })}
        aria-valuemin={0}
        aria-valuemax={Math.floor(loop)}
        aria-valuenow={second}
        aria-valuetext={tune ? text({ en: `${tune.title}, ${clock(second)} of ${clock(loop)}`, de: `${tune.title}, ${clock(second)} von ${clock(loop)}` }) : text({ en: "No record on yet", de: "Noch keine Platte aufgelegt" })}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        className={cn("absolute left-[12.7%] top-[13.25%] aspect-square w-[54%] touch-none rounded-full", held ? "cursor-grabbing" : "cursor-grab")}
      >
        {/* The light stays where it is. Only what is printed or scratched on the record turns. */}
        <div ref={label} className="size-full">
          <svg viewBox="0 0 540 540" className="size-full" aria-hidden>
            {[176, 201, 226, 250].map((r, i) => (
              <circle key={r} cx="270" cy="270" r={r} fill="none" stroke="#fff" strokeOpacity={i % 2 ? 0.2 : 0.13} strokeWidth="1.4" strokeDasharray={`${r * (1.1 + i * 0.5)} ${r * 0.9}`} transform={`rotate(${i * 80} 270 270)`} />
            ))}
            <circle cx="270" cy="270" r="131" fill={tune?.tint ?? "#2a0e45"} />
            <circle cx="270" cy="270" r="122" fill="#1b0b30" />
            <image href="/logo-small.webp" x="186" y="176" width="168" height="168" />
            <path id="rim" d="M270 164 a106 106 0 1 1 -0.01 0" fill="none" />
            <text fill="#fff" fillOpacity="0.85" fontSize="19" fontWeight="600"><textPath href="#rim" startOffset="50%" textAnchor="middle">{season ? text(labelOf(season)) : tune ? tune.title : "VectoBeat"}</textPath></text>
            <circle cx="270" cy="270" r="7" fill="#f5e6d8" />
          </svg>
        </div>
      </div>
      <div ref={arm} aria-hidden className="pointer-events-none absolute inset-0" style={{ transformOrigin: "81.6% 25%" }}>
        <Image src="/3d/turntable-arm.webp" alt="" fill sizes="(min-width: 1024px) 620px, 96vw" className="object-contain" />
      </div>
    </div>
  )
}
