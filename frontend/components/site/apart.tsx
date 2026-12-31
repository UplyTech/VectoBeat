"use client"

import { useEffect, useRef, useState } from "react"
import { calm } from "@/lib/motion"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const FRAMES = 40
const frame = (i: number) => `/3d/apart/${String(i).padStart(2, "0")}.webp`

/** One part after the other finds its place. Each note belongs to the part that arrives while it is shown. */
const NOTES = [
  { at: 0, title: { en: "One evening, taken apart.", de: "Ein Abend, zerlegt." }, body: { en: "Scroll on, then it puts itself together.", de: "Scroll weiter, dann baut er sich zusammen." } },
  { at: 0.24, title: { en: "The circuit board is open.", de: "Die Platine liegt offen." }, body: { en: "The source code is on GitHub. Anyone can look inside.", de: "Der Quellcode steht auf GitHub. Jeder kann hineinsehen." } },
  { at: 0.46, title: { en: "The record is up to you.", de: "Die Platte bringst du mit." }, body: { en: "A title or a link behind /play is enough, and the song is on.", de: "Ein Titel oder Link hinter /play reicht, schon liegt das Lied auf." } },
  { at: 0.68, title: { en: "The knobs are in your browser.", de: "Die Knöpfe sind im Browser." }, body: { en: "Volume, order, playlists: the Control Panel does it, on a phone too.", de: "Lautstärke, Reihenfolge, Playlists: alles im Control Panel, auch am Handy." } },
  { at: 0.88, title: { en: "Needle down.", de: "Nadel runter." }, body: { en: "Everyone in the channel hears the same second of the same song.", de: "Alle im Kanal hören dieselbe Sekunde desselben Lieds." } },
]

/** A record player in its parts. Scrolling puts it together, scrolling back takes it apart again. */
export function Apart() {
  const text = useText()
  const box = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [note, setNote] = useState(0)

  useEffect(() => {
    const section = box.current
    const sheet = canvas.current
    const pen = sheet?.getContext("2d")
    if (!section || !sheet || !pen) return
    const pictures: HTMLImageElement[] = []
    let wanted = calm() ? FRAMES - 1 : 0
    let drawn = -1
    let queued = 0
    const draw = () => {
      queued = 0
      // Until the exact picture is there, the nearest one that has arrived does.
      let i = wanted
      while (i > 0 && !pictures[i]?.complete) i -= 1
      const picture = pictures[i]
      if (!picture?.complete || !picture.naturalWidth || i === drawn) return
      drawn = i
      pen.clearRect(0, 0, sheet.width, sheet.height)
      pen.drawImage(picture, 0, 0, sheet.width, sheet.height)
    }
    const ask = () => (queued ||= window.requestAnimationFrame(draw))
    const scroll = () => {
      const { top, height } = section.getBoundingClientRect()
      const way = Math.min(1, Math.max(0, -top / Math.max(1, height - window.innerHeight)))
      setNote(NOTES.findLastIndex((entry) => way >= entry.at))
      if (!calm()) wanted = Math.round(Math.min(1, way / 0.9) * (FRAMES - 1))
      ask()
    }
    const load = () => {
      for (let i = 0; i < FRAMES; i += 1) {
        if (calm() && i !== FRAMES - 1) continue
        const picture = new window.Image()
        picture.onload = ask
        picture.src = frame(i)
        pictures[i] = picture
      }
    }
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      near.disconnect()
      load()
    }, { rootMargin: "1200px" })
    near.observe(section)
    scroll()
    window.addEventListener("scroll", scroll, { passive: true })
    window.addEventListener("resize", scroll)
    return () => {
      near.disconnect()
      window.cancelAnimationFrame(queued)
      window.removeEventListener("scroll", scroll)
      window.removeEventListener("resize", scroll)
    }
  }, [])

  return (
    <section ref={box} data-still aria-label={text({ en: "What VectoBeat is made of", de: "Woraus VectoBeat besteht" })} className="relative mt-24 h-[420vh] bg-[#1d0d3d] motion-reduce:h-auto">
      <div className="sticky top-16 flex h-[calc(100dvh-4rem)] flex-col justify-center overflow-hidden motion-reduce:static motion-reduce:h-auto motion-reduce:py-20">
        <div className="wrap grid items-center gap-x-10 gap-y-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ol className="relative order-2 grid lg:order-1">
            {NOTES.map((entry, i) => (
              <li key={entry.at} className={cn("[grid-area:1/1] transition-[opacity,transform] duration-500 motion-reduce:[grid-area:auto] motion-reduce:mb-8 motion-reduce:!translate-y-0 motion-reduce:!opacity-100", i === note ? "opacity-100" : i < note ? "-translate-y-10 opacity-0" : "translate-y-10 opacity-0")}>
                <h2 className="text-4xl font-extrabold sm:text-6xl">{text(entry.title)}</h2>
                <p className="mt-4 max-w-[36ch] text-lg text-foreground/85 sm:text-2xl">{text(entry.body)}</p>
              </li>
            ))}
          </ol>
          <canvas ref={canvas} width={960} height={848} aria-hidden className="order-1 -mx-8 w-[calc(100%+4rem)] max-w-none sm:mx-auto sm:w-full sm:max-w-[70dvh] lg:order-2 lg:max-w-none lg:scale-[1.18]" />
        </div>
      </div>
    </section>
  )
}
