"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type PropName =
  | "record" | "badge" | "headphones" | "gamepad" | "lamp" | "lock" | "cassette" | "bubble" | "code" | "server"

const VIEWS = 16
const frame = (name: PropName, index: number) => `/3d/${name}-${String(index).padStart(2, "0")}.webp`

/**
 * A rendered object that turns while the page scrolls and leans towards the pointer.
 * It is 16 pictures from around the object; the others load once it comes near the screen.
 */
export function Prop3D({ name, className, start = 4 }: { name: PropName; className?: string; start?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(start)

  useEffect(() => {
    const element = box.current
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let near = false
    let loaded = false
    let queued = 0
    const pictures: HTMLImageElement[] = []

    const update = () => {
      queued = 0
      const rect = element.getBoundingClientRect()
      const passed = 1 - (rect.top + rect.height / 2) / window.innerHeight
      const turn = Math.sin(Math.min(1.2, Math.max(-0.2, passed)) * Math.PI)
      setIndex(Math.round(start + turn * (VIEWS - 1 - start)))
    }
    const request = () => {
      if (near && loaded && !queued) queued = window.requestAnimationFrame(update)
    }
    const lean = (event: PointerEvent) => {
      if (!near) return
      const rect = element.getBoundingClientRect()
      const x = (event.clientX - rect.left - rect.width / 2) / window.innerWidth
      const y = (event.clientY - rect.top - rect.height / 2) / window.innerHeight
      element.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting
        if (!near || pictures.length) return
        for (let i = 0; i < VIEWS; i += 1) {
          const picture = new window.Image()
          picture.src = frame(name, i)
          pictures.push(picture)
        }
        void Promise.allSettled(pictures.map((picture) => picture.decode())).then(() => {
          loaded = true
          request()
        })
      },
      { rootMargin: "200px" },
    )
    observer.observe(element)
    window.addEventListener("scroll", request, { passive: true })
    window.addEventListener("pointermove", lean, { passive: true })
    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(queued)
      window.removeEventListener("scroll", request)
      window.removeEventListener("pointermove", lean)
    }
  }, [name, start])

  return (
    <div ref={box} aria-hidden className={cn("aspect-square transition-transform duration-300 ease-out", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- frames are swapped by hand */}
      <img src={frame(name, index)} alt="" width={640} height={640} className="h-full w-full object-contain" draggable={false} />
    </div>
  )
}
