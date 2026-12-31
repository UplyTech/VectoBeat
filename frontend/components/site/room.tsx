"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { Pause, Play } from "lucide-react"
import { calm } from "@/lib/motion"
import { lightAt } from "@/lib/sound/beat"
import { commandLine } from "@/lib/command-names"
import { deck } from "@/lib/sound/deck"
import { useDeck } from "@/lib/sound/use-deck"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** In the film they nod four times in two seconds, down on the first frame. */
const FILM_BPM = 120
const FILM_SECONDS = 2
/** Lamps on the left and on the right take turns. Both are about equally bright, so the colour moves and nothing flashes. */
const LIGHTS = [
  "radial-gradient(60% 90% at 12% 18%, rgb(255 138 30 / .55), transparent 70%)",
  "radial-gradient(60% 90% at 88% 22%, rgb(143 91 255 / .75), transparent 70%)",
]

/** Five friends on a sofa. Grey and quiet, until music plays: then there is colour, everybody nods, and the light follows the beat. */
export function Room() {
  const text = useText()
  const language = useUiLanguage()
  const box = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const lamps = useRef<HTMLDivElement>(null)
  const { tune, playing, loading } = useDeck()
  const lively = playing && !loading
  const [near, setNear] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "200px" })
    if (box.current) observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const film = video.current
    if (!film || !tune || !lively || !near || calm()) return film?.pause()
    let raf = 0
    let light = -1
    film.playbackRate = tune.bpm / FILM_BPM
    film.currentTime = ((deck.beat() * 60) / FILM_BPM) % FILM_SECONDS
    void film.play().catch(() => undefined)
    const tick = () => {
      raf = window.requestAnimationFrame(tick)
      const beat = deck.beat()
      const next = lightAt(beat, tune.bpm, LIGHTS.length)
      if (next !== light && lamps.current) {
        light = next
        ;[...lamps.current.children].forEach((lamp, i) => ((lamp as HTMLElement).style.opacity = i === next ? "1" : "0"))
      }
      // The film catches up or waits a little, instead of jumping. A record in the hand is left alone.
      const speed = deck.speed()
      if (speed < 0.5) return
      let behind = (((beat * 60) / FILM_BPM - film.currentTime) % FILM_SECONDS + FILM_SECONDS) % FILM_SECONDS
      if (behind > FILM_SECONDS / 2) behind -= FILM_SECONDS
      film.playbackRate = Math.max(0.25, (tune.bpm / FILM_BPM) * (1 + Math.max(-0.4, Math.min(0.4, behind * 1.5))))
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [tune, lively, near])

  return (
    <section className="wrap" aria-label={text({ en: "A quiet evening gets music", de: "Ein stiller Abend bekommt Musik" })}>
      <div ref={box} className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-border bg-[#0b0b0c] sm:aspect-video">
        <Image src="/3d/room-quiet.webp" alt="" fill sizes="1152px" className="object-cover brightness-125 grayscale" />
        <div className={cn("absolute inset-0 transition-opacity duration-[1400ms]", lively ? "opacity-100" : "opacity-0")}>
          <video ref={video} muted loop playsInline preload="none" poster="/3d/party.webp" className="h-full w-full object-cover">
            <source src="/3d/party.mp4" type="video/mp4" />
          </video>
          <div ref={lamps} aria-hidden className="absolute inset-0 mix-blend-soft-light">
            {LIGHTS.map((background) => (
              <span key={background} className="absolute inset-0 opacity-0 transition-opacity duration-200" style={{ background }} />
            ))}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 bg-linear-to-t from-black/85 via-black/45 to-transparent p-5 pt-28 sm:p-8 sm:pt-36">
          <p className="font-display max-w-[17ch] text-3xl font-extrabold leading-[1.05] text-white sm:text-5xl">
            {lively
              ? text({ en: "One command later.", de: "Ein Befehl später." })
              : text({ en: "Everyone is there. Nobody talks.", de: "Alle sind da. Keiner redet." })}
          </p>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("demo:run", { detail: playing ? "/pause" : tune ? "/resume" : "/play Rooftop Static" }))} className="btn btn-lg bg-white font-mono text-black hover:bg-primary">
            {playing ? <Pause size={20} /> : <Play size={20} />} {commandLine(playing ? "/pause" : "/play", language)}
          </button>
        </div>
      </div>
    </section>
  )
}
