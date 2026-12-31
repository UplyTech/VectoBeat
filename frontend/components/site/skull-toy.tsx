"use client"

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { useSeason } from "@/lib/hooks/useSeason"
import { greetingOf } from "@/lib/season-words"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { calm } from "@/lib/motion"

const VIEWS = 24
const src = (name: string) => `/3d/skull-${name}.webp`
const view = (index: number) => src(`turn-${String(index).padStart(2, "0")}`)
/** A tap may wobble this much, in pixels. */
const TAP = 7
/** Pixels of finger for one picture further. */
const PER_VIEW = 13

const WORDS = [
  { en: "Hey. Not the head.", de: "He. Nicht am Kopf." },
  { en: "I have nothing but this.", de: "Ich hab doch nur den." },
  { en: "Softer. I am an antique.", de: "Sachte. Ich bin antik." },
  { en: "Fine. Once more, then music.", de: "Na gut. Einmal noch, dann Musik." },
]

/** On festive days it wears a hat until somebody touches it. */
const HATS = { halloween: "halloween", winter: "winter", newyear: "party", birthday: "party" } as const

/** The skull to turn with the finger and to poke. The other 23 sides load when somebody reaches for it. */
export function SkullToy({ className }: { className?: string }) {
  const text = useText()
  const image = useRef<HTMLImageElement>(null)
  const body = useRef<HTMLSpanElement>(null)
  const angle = useRef(0)
  const speed = useRef(0)
  const grip = useRef<{ x: number; from: number; far: number } | null>(null)
  const raf = useRef(0)
  const mood = useRef(0)
  const loaded = useRef(false)
  const [pokes, setPokes] = useState(0)
  const season = useSeason()
  const [touched, setTouched] = useState(false)
  const dressed = season && !touched

  useEffect(
    () => () => {
      window.cancelAnimationFrame(raf.current)
      window.clearTimeout(mood.current)
    },
    [],
  )

  const load = () => {
    if (loaded.current) return
    loaded.current = true
    for (let i = 0; i < VIEWS; i += 1) new window.Image().src = view(i)
  }
  const show = () => {
    window.clearTimeout(mood.current)
    if (image.current) image.current.src = view(((Math.round(angle.current) % VIEWS) + VIEWS) % VIEWS)
  }
  /** Runs out slowly after the push and comes to rest facing the reader. */
  const roll = () => {
    window.cancelAnimationFrame(raf.current)
    if (calm()) {
      angle.current = 0
      return show()
    }
    const tick = () => {
      speed.current *= 0.965
      const home = Math.round(angle.current / VIEWS) * VIEWS
      if (Math.abs(speed.current) < 0.12) angle.current += (home - angle.current) * 0.06
      else angle.current += speed.current
      if (Math.abs(speed.current) < 0.12 && Math.abs(home - angle.current) < 0.3) {
        angle.current = 0
        return show()
      }
      show()
      raf.current = window.requestAnimationFrame(tick)
    }
    raf.current = window.requestAnimationFrame(tick)
  }
  const poke = () => {
    setTouched(true)
    window.cancelAnimationFrame(raf.current)
    window.clearTimeout(mood.current)
    angle.current = 0
    setPokes((count) => count + 1)
    if (!image.current) return
    image.current.src = src("oops")
    if (!calm()) {
      body.current?.animate(
        [{ transform: "none" }, { transform: "translateY(-9%) rotate(-7deg)", offset: 0.28 }, { transform: "translateY(0) rotate(4deg) scaleY(.96)", offset: 0.62 }, { transform: "none" }],
        { duration: 520, easing: "cubic-bezier(.3,.7,.3,1)" },
      )
    }
    mood.current = window.setTimeout(() => {
      if (image.current) image.current.src = src("happy")
      mood.current = window.setTimeout(show, 1500)
    }, 750)
  }

  const down = (event: PointerEvent) => {
    load()
    event.currentTarget.setPointerCapture(event.pointerId)
    window.cancelAnimationFrame(raf.current)
    grip.current = { x: event.clientX, from: angle.current, far: 0 }
    speed.current = 0
  }
  const move = (event: PointerEvent) => {
    const held = grip.current
    if (!held) return
    const next = held.from + (event.clientX - held.x) / PER_VIEW
    held.far = Math.max(held.far, Math.abs(event.clientX - held.x))
    if (held.far < TAP) return
    if (!touched) setTouched(true)
    speed.current = speed.current * 0.6 + (next - angle.current) * 0.4
    angle.current = next
    show()
  }
  const up = () => {
    const held = grip.current
    grip.current = null
    if (held && held.far >= TAP) roll()
  }
  /** A click comes from the mouse, the finger and the keyboard, but also at the end of a turn. */
  const far = useRef(0)
  const key = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    load()
    setTouched(true)
    window.cancelAnimationFrame(raf.current)
    angle.current = Math.round(angle.current) + (event.key === "ArrowRight" ? 1 : -1)
    show()
  }

  return (
    <div className={cn("relative select-none", className)}>
      <p role="status" className={cn("absolute inset-x-0 -top-4 z-10 mx-auto w-fit max-w-[95%] rounded-2xl bg-white px-4 py-2 text-center font-semibold text-black transition-opacity duration-200", pokes || dressed ? "opacity-100" : "opacity-0", dressed && "-top-16")}>
        {dressed ? text(greetingOf(season)) : pokes > 0 && text(WORDS[(pokes - 1) % WORDS.length])}
      </p>
      <button
        type="button"
        onPointerEnter={load}
        onPointerDown={(event) => { far.current = 0; down(event) }}
        onPointerMove={(event) => { move(event); far.current = grip.current?.far ?? far.current }}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={() => { if (far.current < TAP) poke(); far.current = 0 }}
        onKeyDown={key}
        aria-label={text({ en: "Skull. Turn it with the arrow keys, poke it with Enter.", de: "Totenkopf. Mit den Pfeiltasten drehen, mit Enter anstupsen." })}
        className="block w-full touch-pan-y cursor-grab rounded-3xl active:cursor-grabbing"
      >
        <span ref={body} className="relative block origin-bottom">
          {/* eslint-disable-next-line @next/next/no-img-element -- frames are swapped by hand */}
          <img ref={image} src={view(0)} alt="" width={560} height={560} loading="lazy" draggable={false} className={cn("pointer-events-none aspect-square w-full object-contain", dressed && "opacity-0")} />
          {/* The camera stands further back in this picture, so that the hat fits in. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- lies exactly on the other picture */}
          {dressed && <img src={src(HATS[season.id])} alt="" width={736} height={736} draggable={false} className="pointer-events-none absolute left-1/2 top-1/2 w-[131.6%] max-w-none -translate-x-1/2 -translate-y-[60.5%]" />}
        </span>
      </button>
    </div>
  )
}
