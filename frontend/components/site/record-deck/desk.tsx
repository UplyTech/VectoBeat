"use client"

/** The faders. */
import { useEffect, useRef, type CSSProperties } from "react"
import Image from "next/image"
import { RotateCcw } from "lucide-react"
import { BANDS, deck } from "@/lib/sound/deck"
import { useDeck } from "@/lib/sound/use-deck"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const COLUMNS = 16

export function Desk({ className }: { className?: string }) {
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
