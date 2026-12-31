"use client"

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import Image from "next/image"
import { Pause, Play, RotateCcw } from "lucide-react"
import { SkullToy } from "./skull-toy"
import { Words } from "./words"
import { useSeason } from "@/lib/hooks/useSeason"
import { calm } from "@/lib/motion"
import { labelOf } from "@/lib/season-words"
import { BANDS, deck } from "@/lib/sound/deck"
import { degreesAt, inLoop, secondsOf, turnBetween } from "@/lib/sound/spin"
import { loopSeconds, TUNES, type Tune, type TuneId } from "@/lib/sound/tunes"
import { useDeck } from "@/lib/sound/use-deck"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const START: TuneId = "rooftop"
const NUDGE = 0.3
const clock = (seconds: number) => `0:${String(Math.floor(seconds)).padStart(2, "0")}`

/** The part of the home page to touch: a record that can be pulled back and forth, a mixing desk and the skull. */
export function RecordDeck() {
  const text = useText()
  const { tune, playing, loading, failed } = useDeck()
  return (
    <section className="wrap pt-28" aria-labelledby="deck-title">
      <div className="grid items-end gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <h2 id="deck-title" className="text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "Go on, touch it.", de: "Fass ruhig alles an." })}</Words></h2>
        <p className="text-lg text-foreground/75">
          {text({ en: "Turn the record and you hear it, forwards and backwards. Push the faders. And yes, the skull notices when you poke it.", de: "Dreh an der Platte, und du hörst es, vorwärts wie rückwärts. Schieb an den Reglern. Und ja, der Totenkopf merkt es, wenn du ihn anstupst." })}
        </p>
      </div>
      <div className="mt-10 grid grid-cols-6 items-end gap-x-2 gap-y-8 sm:gap-x-4 lg:grid-cols-[minmax(0,15fr)_minmax(0,7.6fr)_minmax(0,6fr)]">
        <Turntable className="col-span-6 lg:col-span-1 lg:translate-y-3" />
        <Desk className="col-span-4 lg:col-span-1" />
        <SkullToy className="col-span-2 max-lg:-ml-4 max-lg:self-center lg:col-span-1" />
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-5">
        <button type="button" onClick={() => (tune ? (playing ? deck.pause() : deck.resume()) : void deck.play(START))} className="btn btn-lg bg-white text-black hover:bg-primary">
          {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />} {playing ? text({ en: "Stop the record", de: "Platte anhalten" }) : text({ en: "Start the record", de: "Platte starten" })}
        </button>
        <ul className="flex flex-wrap gap-2.5" aria-label={text({ en: "Choose a record", de: "Platte wählen" })}>
          {TUNES.map((entry) => (
            <li key={entry.id}>
              <button type="button" aria-pressed={entry === tune} onClick={() => void deck.play(entry.id)} className="group flex items-center gap-3 rounded-lg pr-4 text-left hover:text-primary aria-pressed:text-primary">
                <SleeveArt tune={entry} className="size-14 shrink-0 rounded-md transition-transform duration-200 group-hover:-translate-y-1 group-aria-pressed:-translate-y-1 sm:size-16" />
                <span className="font-semibold">{text(entry.style)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p role="status" className="text-foreground/65">
          {failed ? text({ en: "This browser cannot play it. Try another one, or listen in Discord.", de: "Dieser Browser kann das nicht abspielen. Versuch einen anderen, oder hör in Discord rein." }) : loading ? text({ en: "The record is coming …", de: "Platte kommt …" }) : null}
        </p>
      </div>
    </section>
  )
}

/** Four sleeves, each drawn from what the music sounds like. */
export function SleeveArt({ tune, className }: { tune: Tune; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      {tune.id === "low-tide" && (
        <>
          <rect width="64" height="64" fill="#2a1560" />
          <circle cx="45" cy="19" r="9" fill="#ffd9a8" />
          {[34, 42, 50, 58].map((y, i) => <path key={y} d={`M-4 ${y} q9 -6 18 0 t18 0 t18 0 t18 0`} fill="none" stroke="#a874ff" strokeOpacity={0.45 + i * 0.18} strokeWidth="3" />)}
        </>
      )}
      {tune.id === "last-train" && (
        <>
          <rect width="64" height="64" fill="#231046" />
          {[14, 19, 24, 29].map((y, i) => <rect key={y} x={32 - Math.sqrt(256 - (y - 28) ** 2)} y={y - 2} width={2 * Math.sqrt(256 - (y - 28) ** 2)} height={4 - i * 0.6} fill="#ff8a1e" />)}
          <path d="M0 36 H64 M32 36 L4 64 M32 36 L60 64 M32 36 V64 M0 45 H64 M0 55 H64" stroke="#a874ff" strokeWidth="1.6" fill="none" />
        </>
      )}
      {tune.id === "rooftop" && (
        <>
          <rect width="64" height="64" fill="#ff8a1e" />
          <path d="M0 64 V38 H14 V26 H27 V44 H38 V18 H52 V34 H64 V64 Z" fill="#1a0b02" />
          {[[17, 31], [22, 31], [17, 37], [42, 24], [47, 24], [42, 31], [47, 38], [5, 44]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3.6" fill="#ffd9a8" />)}
        </>
      )}
      {tune.id === "loose-cable" && (
        <>
          <rect width="64" height="64" fill="#c9a7ff" />
          <path d="M-3 50 C14 62 20 38 12 28 S24 6 34 18 S30 44 44 40" fill="none" stroke="#1a0b02" strokeWidth="4.5" />
          <path d="M43 34 h8 v12 h-8 z M51 37 h8 M51 43 h8" fill="#ff6b3d" stroke="#ff6b3d" strokeWidth="3" />
        </>
      )}
    </svg>
  )
}

function Turntable({ className }: { className?: string }) {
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

const COLUMNS = 16

function Desk({ className }: { className?: string }) {
  const text = useText()
  const { bands, volume, tune } = useDeck()
  const meter = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!tune) return
    let raf = 0
    const tick = () => {
      raf = window.requestAnimationFrame(tick)
      if (document.hidden || !meter.current) return
      const levels = deck.levels(COLUMNS)
      for (let i = 0; i < COLUMNS; i += 1) (meter.current.children[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.04, levels[i])})`
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [tune])

  const faders = [
    { id: "bass", name: text({ en: "Bass", de: "Bass" }) },
    { id: "voice", name: text({ en: "Voice", de: "Stimme" }) },
    { id: "treble", name: text({ en: "Treble", de: "Höhen" }) },
  ] as const
  const changed = BANDS.some((band) => bands[band] !== 0)

  return (
    <div role="group" aria-label={text({ en: "Mixing desk", de: "Mischpult" })} className={cn("@container relative aspect-[760/1020] select-none", className)}>
      <Image src="/3d/mixer-body.webp" alt="" fill sizes="(min-width: 1024px) 315px, 64vw" className="pointer-events-none object-contain" />
      <div ref={meter} aria-hidden className="absolute left-[14.5%] top-[10.6%] flex h-[13%] w-[71%] items-end gap-[2%]">
        {Array.from({ length: COLUMNS }, (_, i) => (
          <span key={i} className="h-full flex-1 origin-bottom rounded-[1px]" style={{ background: i < 5 ? "#ff8a1e" : i < 11 ? "#ffb878" : "#c9a7ff", transform: "scaleY(.04)" }} />
        ))}
      </div>
      {faders.map((fader, i) => (
        <Fader key={fader.id} at={i} name={fader.name} value={bands[fader.id]} min={-1} max={1} shown={bands[fader.id] === 0 ? text({ en: "middle", de: "Mitte" }) : `${bands[fader.id] > 0 ? "+" : "−"}${Math.round(Math.abs(bands[fader.id]) * 100)} %`} onChange={(value) => deck.turn(fader.id, Math.abs(value) < 0.06 ? 0 : value)} />
      ))}
      <Fader at={3} main name={text({ en: "Volume", de: "Laut" })} value={volume} min={0} max={1} shown={`${Math.round(volume * 100)} %`} onChange={(value) => deck.setVolume(value)} />
      <button type="button" disabled={!changed} onClick={() => BANDS.forEach((band) => deck.turn(band, 0))} aria-label={text({ en: "Put the three faders back to the middle", de: "Die drei Regler zurück in die Mitte" })} title={text({ en: "Back to the middle", de: "Zurück in die Mitte" })} className="absolute bottom-[4%] right-[8%] flex size-11 items-center justify-center rounded-full text-white transition-opacity hover:text-primary disabled:opacity-0">
        <RotateCcw size={18} />
      </button>
    </div>
  )
}

/** A real slider of the browser lies invisibly on the groove; the rendered cap follows it. */
function Fader({ at, name, value, min, max, shown, main, onChange }: { at: number; name: string; value: number; min: number; max: number; shown: string; main?: boolean; onChange: (value: number) => void }) {
  const share = (value - min) / (max - min)
  return (
    <div className="absolute top-[35.8%] h-[43.2%] w-[19%] -translate-x-1/2 rounded-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white" style={{ left: `${[20.4, 40.1, 59.9, 79.6][at]}%` } as CSSProperties}>
      {/* The cap is 160 high and travels 440, measured in the picture. */}
      <Image src={main ? "/3d/mixer-cap-main.webp" : "/3d/mixer-cap.webp"} alt="" width={200} height={160} className="pointer-events-none absolute left-1/2 top-0 h-auto w-[139%] max-w-none" style={{ translate: "-50% -50%", transform: `translateY(${(1 - share) * 275}%)` }} />
      <input type="range" aria-label={name} aria-valuetext={shown} min={min} max={max} step={0.01} value={value} onChange={(event) => onChange(Number(event.target.value))} className="fader absolute left-0 top-1/2 h-[calc(100%+16px)] w-full -translate-y-1/2 opacity-0" />
      <span aria-hidden className="absolute left-1/2 top-full mt-[14%] -translate-x-1/2 whitespace-nowrap text-[max(12px,4.4cqw)] font-semibold text-white">{name}</span>
    </div>
  )
}
