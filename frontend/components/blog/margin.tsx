"use client"

import { useEffect, useState } from "react"
import { Pause, Play } from "lucide-react"
import { SleeveArt } from "@/components/site/record-deck"
import { deck } from "@/lib/sound/deck"
import { tuneById, type TuneId } from "@/lib/sound/tunes"
import { useDeck } from "@/lib/sound/use-deck"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Heading = { id: string; title: string }
const RING = 2 * Math.PI * 27

/** Next to the text: how far one has read, drawn as the groove of a record, and what else is in it. */
export function Contents({ headings }: { headings: Heading[] }) {
  const text = useText()
  const [here, setHere] = useState<string | null>(null)
  const [read, setRead] = useState(0)
  useEffect(() => {
    const measure = () => {
      const body = document.getElementById("article-text")
      if (!body) return
      const box = body.getBoundingClientRect()
      setRead(Math.min(1, Math.max(0, (window.innerHeight * 0.6 - box.top) / box.height)))
      const passed = headings.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight * 0.35)
      setHere(passed.at(-1)?.id ?? null)
    }
    measure()
    window.addEventListener("scroll", measure, { passive: true })
    window.addEventListener("resize", measure)
    return () => {
      window.removeEventListener("scroll", measure)
      window.removeEventListener("resize", measure)
    }
  }, [headings])
  const percent = Math.round(read * 100)
  return (
    <nav aria-label={text({ en: "Contents", de: "Inhalt" })}>
      <p className="flex items-center gap-4">
        <svg viewBox="0 0 64 64" role="img" aria-label={text({ en: `${percent} percent read`, de: `${percent} Prozent gelesen` })} className="size-16 -rotate-90">
          <circle cx="32" cy="32" r="31" fill="#170a2e" />
          <circle cx="32" cy="32" r="27" fill="none" stroke="#ff8a1e" strokeWidth="5" strokeDasharray={`${RING * read} ${RING}`} />
          <circle cx="32" cy="32" r="13" fill="#ff8a1e" /><circle cx="32" cy="32" r="3" fill="#170a2e" />
        </svg>
        <span className="text-lg font-semibold tabular-nums">{percent} %</span>
      </p>
      {headings.length > 1 && (
        <ol className="mt-6 space-y-1">
          {headings.map(({ id, title }) => <li key={id}><a href={`#${id}`} aria-current={here === id ? "location" : undefined} className={cn("block border-l-[3px] py-1.5 pl-4 leading-snug", here === id ? "border-primary font-semibold" : "border-border opacity-70 hover:opacity-100")}>{title}</a></li>)}
        </ol>
      )}
    </nav>
  )
}

/** The song that goes with the article. It only plays when somebody asks for it. */
export function ArticleSong({ id }: { id: TuneId }) {
  const text = useText()
  const { tune, playing } = useDeck()
  const song = tuneById(id)!
  const on = playing && tune?.id === id
  // Leaving the page ends the music.
  useEffect(() => () => deck.pause(), [])
  return (
    <button type="button" onClick={() => (on ? deck.pause() : tune?.id === id ? deck.resume() : void deck.play(id))} className="group flex w-full max-w-sm items-center gap-4 text-left">
      <span className="relative block size-20 shrink-0">
        <span aria-hidden className={cn("absolute inset-1 rounded-full bg-[radial-gradient(circle,#ff8a1e_0_18%,#0b0612_19%_21%,#1c1424_22%_46%,#0b0612_47%_100%)] transition-transform duration-500", on ? "translate-x-[42%] rotate-180" : "translate-x-[14%]")} />
        <SleeveArt tune={song} className="absolute inset-0 size-full rounded-[3px] shadow-lg" />
        <span className="absolute inset-0 grid place-items-center"><span className="grid size-10 place-items-center rounded-full bg-[#1a0b02] text-white">{on ? <Pause aria-hidden size={18} fill="currentColor" /> : <Play aria-hidden size={18} fill="currentColor" className="ml-0.5" />}</span></span>
      </span>
      <span className="pl-6">
        <span className="block font-semibold group-hover:underline">{on ? text({ en: "Stop the music", de: "Musik anhalten" }) : text({ en: "Music to read by", de: "Musik zum Lesen" })}</span>
        <span className="block opacity-70">{song.title}, {text(song.style)}</span>
      </span>
    </button>
  )
}
