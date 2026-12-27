"use client"

import { useEffect, useState, type CSSProperties } from "react"
import Link from "next/link"
import { Tv, X } from "lucide-react"
import { usePlayer } from "./player-context"
import { Skull } from "@/components/site/skull"
import { useText } from "@/lib/ui-language"

export const firstSongKey = (guildId: string) => `panel_first_song_${guildId}`
const COLOURS = ["#ff8a1e", "#a874ff", "#f3e3c8", "#5ec8b8"]
/** Paper strips, always the same ones, so that nothing has to be drawn by chance while React renders. */
const STRIPS = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37 + 9) % 100,
  delay: ((i * 53) % 100) / 70,
  seconds: 2.6 + ((i * 29) % 10) / 6,
  drift: ((i * 71) % 24) - 12,
  turn: 300 + ((i * 97) % 5) * 130,
  colour: COLOURS[i % COLOURS.length],
}))

/** Once per server and device: the very first song has played. */
export function FirstSong() {
  const text = useText()
  const { guildId, state } = usePlayer()
  const [seen, setSeen] = useState(true)
  const first = state?.firstSong
  useEffect(() => {
    if (!first) return
    try {
      setSeen(window.localStorage.getItem(firstSongKey(guildId)) === "1")
    } catch {
      setSeen(false)
    }
  }, [first, guildId])
  if (!first || seen) return null
  const close = () => {
    setSeen(true)
    try {
      window.localStorage.setItem(firstSongKey(guildId), "1")
    } catch {
      // Storage blocked: it may come once more after a reload.
    }
  }
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[54] overflow-hidden">
        {STRIPS.map((strip, i) => (
          <span key={i} className="paper absolute -top-6 h-5 w-2 rounded-[1px]" style={{ left: `${strip.left}%`, background: strip.colour, animationDelay: `${strip.delay}s`, animationDuration: `${strip.seconds}s`, "--drift": `${strip.drift}vw`, "--turn": `${strip.turn}deg` } as CSSProperties} />
        ))}
      </div>
      <section role="status" className="fixed inset-x-3 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-[55] flex items-end gap-4 rounded-2xl border border-primary/50 bg-[#1d1036] p-4 pr-12 shadow-2xl shadow-black/70 sm:left-auto sm:right-6 sm:w-[460px] lg:bottom-28">
        <Skull mood="happy" className="-mb-4 -ml-1 -mt-14 w-28 shrink-0 sm:w-36" />
        <div className="min-w-0">
          <p className="font-display text-xl font-extrabold leading-tight sm:text-2xl">{text({ en: "Your first song", de: "Euer erstes Lied" })}</p>
          <p className="mt-1.5 text-white/85 [overflow-wrap:anywhere]">{text({ en: `“${first.title}” was the very first one on this server. Remember it, one day somebody will ask.`, de: `„${first.title}“ war das allererste auf diesem Server. Merk es dir, irgendwann fragt jemand danach.` })}</p>
          <Link href={`/control-panel/party?guild=${guildId}`} onClick={close} className="mt-1 inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline">
            <Tv aria-hidden size={18} /> {text({ en: "Open the party view", de: "Partyansicht öffnen" })}
          </Link>
        </div>
        <button type="button" onClick={close} aria-label={text({ en: "Close", de: "Schließen" })} className="absolute right-1.5 top-1.5 flex size-11 items-center justify-center rounded-lg text-white/70 hover:text-white">
          <X size={20} />
        </button>
      </section>
    </>
  )
}
