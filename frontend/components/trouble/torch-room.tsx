"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Image from "next/image"
import { Skull } from "@/components/site/skull"
import { calm } from "@/lib/motion"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Hiding places inside the picture, in percent. */
const PLACES = [
  { left: "3%", top: "30%", turn: "rotate-6" },
  { left: "88%", top: "24%", turn: "-rotate-6" },
  { left: "74%", top: "58%", turn: "rotate-3" },
]

/** A dark living room and a torch that follows the pointer or the finger. One of the five friends is hiding in it. */
export function TorchRoom({ children }: { children: ReactNode }) {
  const text = useText()
  const box = useRef<HTMLDivElement>(null)
  const dark = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState(0)
  const [found, setFound] = useState(false)

  useEffect(() => setPlace(Math.floor(Math.random() * PLACES.length)), [])

  useEffect(() => {
    const room = box.current
    const cover = dark.current
    if (!room || !cover) return
    const size = () => room.getBoundingClientRect()
    const light = { x: size().width * 0.72, y: size().height * 0.42 }
    const aim = { ...light }
    let handled = false
    let raf = 0
    const put = () => {
      cover.style.transform = `translate3d(${light.x}px, ${light.y}px, 0)`
    }
    put()
    if (calm()) {
      // The light only moves when somebody asks for it.
      const jump = (event: PointerEvent) => {
        const { left, top } = size()
        Object.assign(light, { x: event.clientX - left, y: event.clientY - top })
        put()
      }
      room.addEventListener("pointerdown", jump)
      return () => room.removeEventListener("pointerdown", jump)
    }
    const point = (event: PointerEvent) => {
      const { left, top } = size()
      handled = true
      Object.assign(aim, { x: event.clientX - left, y: event.clientY - top })
    }
    const focus = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement) || !event.target.dataset.hidden) return
      const { left, top } = size()
      const spot = event.target.getBoundingClientRect()
      handled = true
      Object.assign(aim, { x: spot.left - left + spot.width / 2, y: spot.top - top + spot.height / 2 })
    }
    const tick = (now: number) => {
      raf = window.requestAnimationFrame(tick)
      if (!handled) {
        const { width, height } = size()
        Object.assign(aim, { x: width * (0.55 + 0.36 * Math.sin(now / 2300)), y: height * (0.42 + 0.2 * Math.sin(now / 1500)) })
      }
      light.x += (aim.x - light.x) * 0.14
      light.y += (aim.y - light.y) * 0.14
      put()
    }
    raf = window.requestAnimationFrame(tick)
    room.addEventListener("pointermove", point)
    room.addEventListener("pointerdown", point)
    room.addEventListener("focusin", focus)
    return () => {
      window.cancelAnimationFrame(raf)
      room.removeEventListener("pointermove", point)
      room.removeEventListener("pointerdown", point)
      room.removeEventListener("focusin", focus)
    }
  }, [])

  const spot = PLACES[place]
  return (
    <div ref={box} className="relative min-h-[92dvh] touch-pan-y overflow-hidden bg-black">
      <Image src="/3d/room-off.webp" alt="" fill sizes="100vw" className="object-cover object-[70%_50%] brightness-[2.6]" priority />
      <button
        type="button"
        data-hidden="yes"
        onClick={() => setFound(true)}
        aria-label={text({ en: "Somebody is hiding here", de: "Hier versteckt sich jemand" })}
        className={cn("absolute w-24 sm:w-32", spot.turn)}
        style={{ left: spot.left, top: spot.top }}
      >
        <Image src="/3d/guest-3.webp" alt="" width={210} height={210} className="w-full" />
      </button>
      {/* One large dark sheet with a hole, moved as a whole. */}
      <div ref={dark} aria-hidden className="pointer-events-none absolute left-0 top-0 will-change-transform">
        <div className="absolute size-[max(3200px,260vmax)] -translate-x-1/2 -translate-y-1/2" style={{ background: "radial-gradient(circle, transparent 0, rgb(0 0 0 / .1) clamp(70px, 9vw, 130px), rgb(0 0 0 / .94) clamp(150px, 19vw, 270px), rgb(0 0 0 / .965) clamp(151px, 20vw, 271px))" }} />
      </div>
      <div className="wrap pointer-events-none relative flex min-h-[92dvh] flex-col justify-end pb-14 pt-28 sm:pb-20">
        <Skull mood="search" className="w-36 sm:w-52" />
        <div className="[text-shadow:0_0_14px_#000,0_0_4px_#000] *:pointer-events-auto [&_a]:[text-shadow:none]">{children}</div>
        <p role="status" className="mt-6 min-h-7 text-lg text-white/85">
          {found ? text({ en: "Found. The page, unfortunately, is still gone.", de: "Gefunden. Die Seite leider nicht." }) : text({ en: "One of the five is hiding. Take the torch.", de: "Einer von den fünfen versteckt sich. Nimm die Taschenlampe." })}
        </p>
      </div>
    </div>
  )
}
