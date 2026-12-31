"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { heightOf, lift, newGame, step, type SkipGame } from "@/lib/games/skip"
import { useText } from "@/lib/ui-language"

/** How many scratches are on the record at the same time, at most. */
const SLOTS = 8

/** Lift the needle over the scratches: a tap anywhere on the record, or the space bar. */
export function SkipGamePanel() {
  const text = useText()
  const [phase, setPhase] = useState<"ready" | "playing" | "over">("ready")
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(0)
  const game = useRef<SkipGame>(newGame())
  const disc = useRef<SVGGElement>(null)
  const marks = useRef<SVGGElement>(null)
  const arm = useRef<SVGGElement>(null)

  const draw = useCallback(() => {
    const now = game.current
    if (disc.current) disc.current.style.transform = `rotate(${-now.turned * 360}deg)`
    if (arm.current) arm.current.style.transform = `translateY(${-heightOf(now) * 34}px)`
    ;[...(marks.current?.children ?? [])].forEach((mark, i) => {
      const scratch = now.scratches[i]
      const line = mark as SVGElement
      line.style.opacity = scratch ? "1" : "0"
      if (scratch) line.style.transform = `rotate(${scratch.at * 360}deg)`
    })
  }, [])

  useEffect(() => {
    draw()
    if (phase !== "playing") return
    let raf = 0
    let last = performance.now()
    let counted = 0
    const tick = (time: number) => {
      game.current = step(game.current, (time - last) / 1000)
      last = time
      draw()
      if (game.current.jumped !== counted) setScore((counted = game.current.jumped))
      if (game.current.over) {
        setBest((old) => Math.max(old, counted))
        setPhase("over")
      } else raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [phase, draw])

  const press = () => {
    if (phase === "playing") {
      game.current = lift(game.current)
      return
    }
    game.current = newGame()
    setScore(0)
    setPhase("playing")
  }

  return (
    <div className="grid items-center gap-x-14 gap-y-8 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <button
        type="button"
        onPointerDown={(event) => { if (event.button === 0) press() }}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter" && event.key !== "ArrowUp") return
          event.preventDefault()
          if (!event.repeat) press()
        }}
        aria-label={phase === "playing" ? text({ en: "Lift the needle", de: "Nadel anheben" }) : text({ en: "Start the game", de: "Spiel starten" })}
        aria-describedby="skip-rules"
        className="mx-auto block w-full max-w-[420px] touch-manipulation select-none rounded-full"
      >
        <svg viewBox="0 0 400 400" aria-hidden className="w-full overflow-visible">
          <circle cx="200" cy="216" r="180" fill="#0c0812" />
          <circle cx="200" cy="216" r="180" fill="none" stroke="#f3e3c8" strokeWidth="5" />
          <g ref={disc} style={{ transformOrigin: "200px 216px" }}>
            {[168, 152, 136, 120, 104].map((r, i) => (
              <circle key={r} cx="200" cy="216" r={r} fill="none" stroke="#fff" strokeOpacity={i % 2 ? 0.24 : 0.12} strokeWidth="1.4" strokeDasharray={`${r * (1.3 + i * 0.4)} ${r * 0.7}`} />
            ))}
            <circle cx="200" cy="216" r="72" fill="#ff8a1e" />
            <image href="/logo-small.webp" x="152" y="168" width="96" height="96" />
            <g ref={marks}>
              {Array.from({ length: SLOTS }, (_, i) => (
                <path key={i} d="M200 40 l-7 18 l12 14 l-9 20 l8 16" fill="none" stroke="#ff6b3d" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" style={{ transformOrigin: "200px 216px", opacity: 0 }} />
              ))}
            </g>
          </g>
          <g ref={arm}>
            <path d="M200 58 V6" stroke="#f3e3c8" strokeWidth="9" strokeLinecap="round" />
            <path d="M187 40 h26 v30 l-13 14 l-13 -14 z" fill="#ff8a1e" />
          </g>
        </svg>
      </button>
      <div>
        <h2 className="text-3xl font-extrabold sm:text-5xl">{text({ en: "While you are here", de: "Wenn du schon mal da bist" })}</h2>
        <p id="skip-rules" className="mt-4 max-w-[42ch] text-lg text-foreground/75">
          {text({ en: "This record is scratched. Lift the needle over the red scratches: tap the record or press the space bar.", de: "Diese Platte hat Kratzer. Heb die Nadel über die roten Stellen: auf die Platte tippen oder Leertaste drücken." })}
        </p>
        <p className="mt-6 flex items-baseline gap-4">
          <span className="font-display text-6xl font-extrabold tabular-nums">{score}</span>
          <span className="text-foreground/65">{best > 0 ? text({ en: `Best: ${best}`, de: `Bestwert: ${best}` }) : text({ en: "scratches so far", de: "Kratzer bisher" })}</span>
        </p>
        <p role="status" className="mt-2 min-h-7 text-foreground/80">
          {phase === "over" && (score < 5 ? text({ en: "Crack. That happens to the best record players.", de: "Knacks. Das passiert den besten Plattenspielern." }) : text({ en: `Crack. ${score} in a row, though. Respect.`, de: `Knacks. Aber ${score} am Stück. Respekt.` }))}
        </p>
        {phase !== "playing" && (
          <button type="button" onClick={press} className="btn btn-lg btn-line mt-4">
            {phase === "over" ? text({ en: "Once more", de: "Noch mal" }) : text({ en: "Put the needle down", de: "Nadel aufsetzen" })}
          </button>
        )}
      </div>
    </div>
  )
}
