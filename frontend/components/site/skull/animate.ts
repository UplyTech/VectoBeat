/** Lets the skull breathe, blink, look and nod. */
import { deck } from "@/lib/sound/deck"
import { COLUMNS, NEEDS, src, BREATH, clamp, AHEAD, LOOK, IDLE, NOD, BEAT, SLEEP, type SkullMood } from "./frames"

type Stage = { element: HTMLElement; image: HTMLImageElement; fade: HTMLImageElement; mood: SkullMood; start: number; first: string }

/** Lets the skull breathe, blink, look and nod. Returns how to stop it. */
export const animateSkull = ({ element, image, fade, mood, start, first }: Stage) => {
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
    else if (mode === "nod") show(NOD[Math.floor((mood === "nod" ? age / BEAT : deck.beat()) * NOD.length) % NOD.length])
    else if (mode === "sleep") show(SLEEP[Math.floor(age / BREATH) % SLEEP.length], shown.startsWith("sleep"))
    else show(mode)
  }

  const touch = (event: Event) => {
    touchedAt = performance.now()
    const point = "touches" in event ? (event as TouchEvent).touches[0] : "clientX" in event ? (event as PointerEvent) : null
    if (point) pointer = { x: point.clientX, y: point.clientY }
    moved = true
  }
  const music = () => {
    const plays = deck.get().playing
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
  const quiet = mood === "auto" ? deck.subscribe(music) : null
  return () => {
    stopped = true
    observer.disconnect()
    window.cancelAnimationFrame(raf)
    for (const name of inputs) window.removeEventListener(name, touch)
    quiet?.()
    fade.getAnimations().forEach((animation) => animation.cancel())
    image.src = src(first)
  }
}
