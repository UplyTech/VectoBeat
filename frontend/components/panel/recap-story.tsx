"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { Pause, Play, Volume2, VolumeX, X } from "lucide-react"
import { useCalm } from "@/lib/hooks/useCalm"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { deck } from "@/lib/sound/deck"
import { useDeck } from "@/lib/sound/use-deck"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const SECONDS = 5
/** Holding the finger longer than this stops the story instead of turning the page. */
const HOLD = 260

/** A recap to tap through, as large as the screen allows. Left goes back, right goes on, holding stops the time. */
export function RecapStory({ pictures, words, title, onClose }: { pictures: string[]; words: string[]; title: string; onClose: () => void }) {
  const text = useText()
  const calm = useCalm()
  const [at, setAt] = useState(0)
  const [stopped, setStopped] = useState(false)
  const [held, setHeld] = useState(false)
  const box = useDialogFocus<HTMLDivElement>(true, onClose)
  const { playing } = useDeck()
  const downAt = useRef(0)
  const last = pictures.length - 1
  /** Who wants less motion turns the pages alone. */
  const running = !calm && !stopped && !held

  const go = useCallback((by: number) => setAt((old) => Math.min(last, Math.max(0, old + by))), [last])
  useEffect(() => () => deck.stop(), [])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(1)
      else if (event.key === "ArrowLeft") go(-1)
      else if (event.key === " " && !(event.target as Element).closest("button")) setStopped((old) => !old)
      else return
      event.preventDefault()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [go])

  const down = (event: PointerEvent) => {
    if (event.button) return
    downAt.current = event.timeStamp
    setHeld(true)
  }
  const up = (event: PointerEvent, by: number) => {
    if (!held) return
    setHeld(false)
    if (event.timeStamp - downAt.current < HOLD) go(by)
  }
  const button = "flex size-11 items-center justify-center rounded-full bg-black/45 text-white hover:bg-white hover:text-black"
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0a0610] outline-none">
      <div className="relative h-full max-h-[calc(100vw*16/9)] w-full max-w-[calc(100dvh*9/16)] select-none overflow-hidden sm:h-[94dvh] sm:max-w-[calc(94dvh*9/16)] sm:rounded-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser */}
        <img key={at} src={pictures[at]} alt={words[at]} draggable={false} className="story-in absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 flex" onContextMenu={(event) => event.preventDefault()}>
          <button type="button" tabIndex={-1} disabled={at === 0} aria-label={text({ en: "Back", de: "Zurück" })} onPointerDown={down} onPointerUp={(event) => up(event, -1)} onPointerCancel={() => setHeld(false)} className="h-full w-[32%] touch-manipulation" />
          <button type="button" aria-label={at === last ? text({ en: "Last picture", de: "Letztes Bild" }) : text({ en: "Next", de: "Weiter" })} onKeyDown={(event) => { if (event.key === "Enter") go(1) }} onPointerDown={down} onPointerUp={(event) => up(event, 1)} onPointerCancel={() => setHeld(false)} className="h-full flex-1 touch-manipulation outline-offset-[-6px]" />
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-x-3 top-[max(.75rem,env(safe-area-inset-top))] flex gap-1">
          {pictures.map((_, i) => (
            <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/35">
              <span
                key={`${i}-${at}`}
                className={cn("block size-full origin-left rounded-full bg-white", i === at && !calm && "story-bar")}
                style={{ transform: i < at || (i === at && calm) ? "none" : i > at ? "scaleX(0)" : undefined, animationDuration: `${SECONDS}s`, animationPlayState: running ? "running" : "paused" } as CSSProperties}
                onAnimationEnd={() => i === at && go(1)}
              />
            </span>
          ))}
        </div>
        <div className="absolute right-3 top-[max(1.6rem,calc(env(safe-area-inset-top)+.9rem))] flex gap-2">
          <button type="button" aria-pressed={playing} onClick={() => (playing ? deck.pause() : void deck.play("last-train"))} aria-label={playing ? text({ en: "Music off", de: "Musik aus" }) : text({ en: "Music on", de: "Musik an" })} className={button}>
            {playing ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          {!calm && (
            <button type="button" onClick={() => setStopped(!stopped)} aria-label={stopped ? text({ en: "Go on", de: "Weiterlaufen lassen" }) : text({ en: "Stop here", de: "Hier anhalten" })} className={button}>
              {stopped ? <Play size={20} /> : <Pause size={20} />}
            </button>
          )}
          <button type="button" onClick={onClose} aria-label={text({ en: "Close", de: "Schließen" })} className={button}><X size={20} /></button>
        </div>
        <p aria-live="polite" className="sr-only">{text({ en: `Picture ${at + 1} of ${pictures.length}. ${words[at]}`, de: `Bild ${at + 1} von ${pictures.length}. ${words[at]}` })}</p>
      </div>
    </div>
  )
}
