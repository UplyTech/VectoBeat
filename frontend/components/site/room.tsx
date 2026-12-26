"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { Pause, Play } from "lucide-react"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Five friends on a sofa. Quiet at first; scrolling in or pressing play turns the evening around. */
export function Room() {
  const text = useText()
  const box = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [scrolledIn, setScrolledIn] = useState(false)
  const [playing, setPlaying] = useState(false)
  /** Someone pressed pause: then the room stays quiet, even while it is in view. */
  const [hushed, setHushed] = useState(false)
  const lively = playing || (scrolledIn && !hushed)

  useEffect(() => {
    const onState = (event: Event) => {
      const now = (event as CustomEvent<boolean>).detail
      setPlaying((before) => {
        if (before !== now) setHushed(!now)
        return now
      })
    }
    window.addEventListener("demo:state", onState)
    const observer = new IntersectionObserver(([entry]) => setScrolledIn(entry.intersectionRatio > 0.72), { threshold: [0, 0.72, 0.8] })
    if (box.current) observer.observe(box.current)
    return () => {
      window.removeEventListener("demo:state", onState)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const element = video.current
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    if (lively) void element.play().catch(() => undefined)
    else element.pause()
  }, [lively])

  return (
    <section className="wrap" aria-label={text({ en: "A quiet evening gets music", de: "Ein stiller Abend bekommt Musik" })}>
      <div ref={box} className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-border bg-[#0c0712] sm:aspect-video">
        <Image src="/3d/room-quiet.webp" alt="" fill sizes="1152px" className="object-cover" />
        <video ref={video} muted loop playsInline preload="none" poster="/3d/party.webp" className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-700", lively ? "opacity-100" : "opacity-0")}>
          <source src="/3d/party.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 bg-linear-to-t from-black/85 via-black/45 to-transparent p-5 pt-28 sm:p-8 sm:pt-36">
          <p className="font-display max-w-[17ch] text-3xl font-extrabold leading-[1.05] text-white sm:text-5xl">
            {lively
              ? text({ en: "One command later.", de: "Ein Befehl später." })
              : text({ en: "Everyone is there. Nobody talks.", de: "Alle sind da. Keiner redet." })}
          </p>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("demo:run", { detail: playing ? "/pause" : "/play Rooftop Static" }))} className="btn btn-lg bg-white font-mono text-black hover:bg-primary">
            {playing ? <Pause size={20} /> : <Play size={20} />} {playing ? "/pause" : "/play"}
          </button>
        </div>
      </div>
    </section>
  )
}
