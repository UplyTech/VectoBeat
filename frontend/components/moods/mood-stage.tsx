"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"
import { CopyCommand } from "@/components/blog/copy-command"
import { Scene } from "@/components/blog/scene"
import { SCENES } from "@/components/blog/scenes"
import { ALL_MOODS } from "@/lib/moods"
import { deck } from "@/lib/sound/deck"
import { TUNES } from "@/lib/sound/tunes"
import { useDeck } from "@/lib/sound/use-deck"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** One mood fills the whole page: colour, picture, a sample to listen to and commands to copy. */
export function MoodStage() {
  const text = useText()
  const { tune, playing } = useDeck()
  const [id, setId] = useState(ALL_MOODS[0].id)
  const stage = useRef<HTMLDivElement>(null)
  const at = Math.max(0, ALL_MOODS.findIndex((entry) => entry.id === id))
  const mood = ALL_MOODS[at]
  const { ground, ink } = SCENES[mood.scene]
  const light = ink !== "#ffffff"
  const sample = TUNES.find((entry) => entry.id === mood.tune)!
  const on = playing && tune?.id === mood.tune

  useEffect(() => {
    const read = () => ALL_MOODS.some((entry) => `#${entry.id}` === window.location.hash) && setId(window.location.hash.slice(1))
    read()
    window.addEventListener("hashchange", read)
    return () => {
      window.removeEventListener("hashchange", read)
      deck.pause()
    }
  }, [])

  const choose = (next: string) => {
    setId(next)
    window.history.replaceState(null, "", `#${next}`)
    const wanted = ALL_MOODS.find((entry) => entry.id === next)!.tune
    // Music that is on goes along with the mood. Silence stays silence.
    if (playing && tune?.id !== wanted) void deck.play(wanted)
  }

  return (
    <div ref={stage} className="pt-16 transition-colors duration-700" style={{ backgroundColor: ground, color: ink }}>
      <div className="wrap pb-16 pt-10 md:pb-24 md:pt-14">
        <h1 className="font-display text-4xl font-extrabold sm:text-6xl">{text({ en: "What kind of evening is it?", de: "Was wird das für ein Abend?" })}</h1>
        <div role="group" aria-label={text({ en: "Mood", de: "Stimmung" })} className="mt-7 flex flex-wrap gap-2.5">
          {ALL_MOODS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={entry.id === id}
              onClick={() => choose(entry.id)}
              className={cn("min-h-12 px-5 text-lg font-semibold transition-colors", entry.id === id ? "bg-[#1a0b02] text-white" : light ? "bg-black/12 hover:bg-black/25" : "bg-white/16 hover:bg-white/30")}
            >
              {text(entry.name)}
            </button>
          ))}
        </div>

        <div className="mt-10 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div>
            <div key={mood.id} className="overflow-hidden motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"><Scene id={mood.scene} text={text} priority sizes="(min-width: 1024px) 660px, 100vw" className="aspect-video w-full" /></div>
            <button type="button" onClick={() => (on ? deck.pause() : void deck.play(mood.tune))} className="mt-6 inline-flex min-h-14 items-center gap-3 bg-[#1a0b02] px-7 text-lg font-semibold text-white">
              {on ? <Pause aria-hidden size={20} fill="currentColor" /> : <Play aria-hidden size={20} fill="currentColor" />}
              {on ? text({ en: "Stop", de: "Anhalten" }) : text({ en: "Listen in", de: "Reinhören" })}
            </button>
            <p className="mt-3">{text({ en: `“${sample.title}”, one of our own samples. The bot plays the real thing.`, de: `„${sample.title}“, eine Probe von uns. Beim Bot laufen richtige Lieder.` })}</p>
          </div>
          <div aria-live="polite">
            <p className="font-display text-3xl font-extrabold leading-[1.08] sm:text-5xl">{text(mood.line)}</p>
            <p className="mb-3 mt-8 text-xl font-semibold">{text({ en: "Paste one of these into Discord:", de: "Füg eins davon in Discord ein:" })}</p>
            <ul className="space-y-2.5">{mood.searches.map((search) => <li key={search}><CopyCommand command={`/play query:${search}`} /></li>)}</ul>
            <p className="mt-8 max-w-[44ch] text-xl leading-snug">{text(mood.tip)}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
