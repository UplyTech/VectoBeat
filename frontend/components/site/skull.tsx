"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type SkullMood = "auto" | "look" | "nod" | "sleep" | "oops" | "search" | "happy"

const COLUMNS = 5
const AHEAD = 7
const BEAT = 60_000 / 112
const BREATH = 1100
const IDLE = 12_000

const src = (name: string) => `/3d/skull-${name}.webp`
const series = (name: string, count: number) => Array.from({ length: count }, (_, i) => `${name}-${String(i).padStart(2, "0")}`)
const LOOK = series("look", 15)
const NOD = series("nod", 8)
const SLEEP = series("sleep", 4)
/** What each mood needs, most urgent first. */
const NEEDS: Record<SkullMood, string[][]> = {
  auto: [SLEEP, [...LOOK, "blink"], NOD],
  look: [[...LOOK, "blink"]],
  nod: [NOD],
  sleep: [SLEEP],
  oops: [["oops"]],
  search: [["search"]],
  happy: [["happy"]],
}

const clamp = (value: number) => Math.min(1, Math.max(-1, value))

/**
 * The skull from the logo. On "auto" it sleeps until somebody touches the page, then follows the
 * pointer or the last touch, and nods along while the demo plays music.
 * `start` is the direction it faces first: 0 to 14, row by row from the top left, 7 is straight ahead.
 */
export function Skull({ mood = "auto", className, start = AHEAD }: { mood?: SkullMood; className?: string; start?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLImageElement>(null)
  const overlay = useRef<HTMLImageElement>(null)

  const awake = mood === "auto" || mood === "look" ? LOOK[start] : NEEDS[mood][0][0]
  const first = mood === "auto" ? SLEEP[0] : awake

  useEffect(() => {
    const element = box.current
    const image = picture.current
    const fade = overlay.current
    if (!element || !image || !fade || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const ready = new Map<string, HTMLImageElement>()
    let stopped = false
    let requested = false
    let near = false
    let raf = 0
    let last = 0
    let shown = first
    let mode = ""
    let since = 0

    let playing = false
    let touchedAt = -Infinity
    let pointer: { x: number; y: number } | null = null
    let moved = false
    const home = { x: start % COLUMNS, y: Math.floor(start / COLUMNS) }
    const target = { ...home }
    const eyes = { ...home }
    const cell = { ...home }
    let blinkAt = 0

    const load = async () => {
      for (const group of NEEDS[mood]) {
        await Promise.allSettled(
          group.map(async (name) => {
            const frame = new window.Image()
            frame.src = src(name)
            await frame.decode()
            ready.set(name, frame)
          }),
        )
        if (stopped) return
      }
    }

    const show = (name: string, soft = false) => {
      if (name === shown || !ready.has(name)) return
      if (soft) {
        // The new breath fades in on top of the old one, which stays put underneath.
        image.src = src(shown)
        fade.src = src(name)
        fade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: BREATH * 0.9, easing: "ease-in-out", fill: "forwards" })
      } else {
        image.src = src(name)
        fade.getAnimations().forEach((animation) => animation.cancel())
      }
      shown = name
    }

    const look = (now: number, passed: number) => {
      if (moved && pointer) {
        const rect = element.getBoundingClientRect()
        target.x = 2 + 2 * clamp((pointer.x - rect.left - rect.width / 2) / (window.innerWidth * 0.35))
        target.y = 1 + clamp((pointer.y - rect.top - rect.height * 0.45) / (window.innerHeight * 0.35))
        moved = false
      }
      const ease = 1 - Math.exp(-passed / 90)
      for (const axis of ["x", "y"] as const) {
        eyes[axis] += (target[axis] - eyes[axis]) * ease
        // A little stubborn between two directions, so it never trembles on the border.
        if (Math.abs(eyes[axis] - cell[axis]) > 0.6) cell[axis] = Math.round(eyes[axis])
      }
      const index = cell.y * COLUMNS + cell.x
      if (index === AHEAD && now > blinkAt) {
        show("blink")
        if (now > blinkAt + 130) blinkAt = now + 2200 + Math.random() * 3800
        return
      }
      show(LOOK[index])
    }

    const tick = (now: number) => {
      raf = window.requestAnimationFrame(tick)
      const passed = Math.min(100, now - last)
      last = now
      const next = mood !== "auto" ? mood : playing ? "nod" : now - touchedAt < IDLE ? "look" : "sleep"
      if (next !== mode) {
        // Straight ahead with the eyes still shut is how it wakes up.
        if (next === "look") {
          if (mode) {
            Object.assign(eyes, { x: 2, y: 1 })
            Object.assign(cell, { x: 2, y: 1 })
          }
          blinkAt = mode === "sleep" ? now : now + 1800
        }
        mode = next
        since = now
      }
      const age = now - since
      if (mode === "look") look(now, passed)
      else if (mode === "nod") show(NOD[Math.floor(((age % BEAT) / BEAT) * NOD.length)])
      else if (mode === "sleep") show(SLEEP[Math.floor(age / BREATH) % SLEEP.length], shown.startsWith("sleep"))
      else show(mode)
    }

    const touch = (event: Event) => {
      touchedAt = performance.now()
      const point = "touches" in event ? (event as TouchEvent).touches[0] : "clientX" in event ? (event as PointerEvent) : null
      if (point) pointer = { x: point.clientX, y: point.clientY }
      moved = true
    }
    const music = (event: Event) => {
      const plays = Boolean((event as CustomEvent<boolean>).detail)
      // The demo also reports silence when it appears; that is no reason to wake up.
      if (plays !== playing) touchedAt = performance.now()
      playing = plays
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting
        window.cancelAnimationFrame(raf)
        if (!near) return
        if (!requested) {
          requested = true
          void load()
        }
        raf = window.requestAnimationFrame(tick)
      },
      { rootMargin: "200px" },
    )
    observer.observe(element)

    const inputs = ["pointermove", "pointerdown", "touchmove", "scroll", "keydown"]
    if (mood === "auto" || mood === "look") for (const name of inputs) window.addEventListener(name, touch, { passive: true })
    if (mood === "auto") window.addEventListener("demo:state", music)
    return () => {
      stopped = true
      observer.disconnect()
      window.cancelAnimationFrame(raf)
      for (const name of inputs) window.removeEventListener(name, touch)
      window.removeEventListener("demo:state", music)
      fade.getAnimations().forEach((animation) => animation.cancel())
      image.src = src(first)
    }
  }, [mood, start, first])

  return (
    <div ref={box} aria-hidden className={cn("relative aspect-square select-none", className)}>
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={src(awake)} />
        {/* eslint-disable-next-line @next/next/no-img-element -- frames are swapped by hand */}
        <img ref={picture} src={src(first)} alt="" width={560} height={560} decoding="sync" draggable={false} className="h-full w-full object-contain" />
      </picture>
      {/* eslint-disable-next-line @next/next/no-img-element -- frames are swapped by hand */}
      <img ref={overlay} alt="" decoding="sync" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-0" />
    </div>
  )
}
