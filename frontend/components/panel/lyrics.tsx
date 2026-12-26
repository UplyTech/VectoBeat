"use client"

import { useEffect, useRef, useState } from "react"
import { usePlayer, usePosition } from "./player-context"
import { callBot, codeOf, useBotWords } from "./use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Lyrics = { title: string; source: string | null; url: string | null; lines: Array<{ at: number; text: string }> }

/** After scrolling by hand the text waits this long before it follows the song again. */
const HANDS_OFF = 5000
/** Reading starts a little before singing. */
const AHEAD = 400

/** Lines light up as they are sung. A tap on a line jumps there. */
export function LyricsPane({ className }: { className?: string }) {
  const text = useText()
  const words = useBotWords()
  const { guildId, state, act } = usePlayer()
  const position = usePosition()
  const song = state?.nowPlaying
  const key = song ? `${song.title} ${song.author}` : ""
  const [lyrics, setLyrics] = useState<{ key: string; value: Lyrics | null; code?: string } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const touched = useRef(0)

  useEffect(() => {
    if (!key) return
    let gone = false
    callBot<Lyrics>(guildId, "lyrics")
      .then((value) => !gone && setLyrics({ key, value }))
      .catch((error) => !gone && setLyrics({ key, value: null, code: codeOf(error) }))
    return () => {
      gone = true
    }
  }, [guildId, key])

  const current = lyrics?.key === key ? lyrics : null
  const lines = current?.value?.lines ?? []
  const line = lines.findLastIndex((entry) => entry.at <= position + AHEAD)

  useEffect(() => {
    const element = box.current?.querySelector<HTMLElement>(`[data-line="${Math.max(0, line)}"]`)
    if (!box.current || !element || Date.now() - touched.current < HANDS_OFF) return
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    box.current.scrollTo({ top: element.offsetTop - box.current.clientHeight * 0.38, behavior: calm ? "auto" : "smooth" })
  }, [line, current])

  const hold = () => {
    touched.current = Date.now()
  }
  if (!song) return <p className={cn("text-foreground/65", className)}>{text({ en: "As soon as a song plays, its lyrics are here.", de: "Sobald ein Song läuft, steht hier sein Text." })}</p>
  if (!current) {
    return (
      <div role="status" className={cn("space-y-4", className)}>
        <span className="sr-only">{text({ en: "Loading lyrics", de: "Liedtext wird geladen" })}</span>
        {[70, 90, 55, 80].map((width) => (
          <span key={width} className="block h-5 rounded bg-foreground/8" style={{ width: `${width}%` }} />
        ))}
      </div>
    )
  }
  if (!lines.length) return <p className={cn("text-foreground/65", className)}>{current.code ? words(current.code) : text({ en: "Nobody has written down the lyrics of this song yet.", de: "Den Text zu diesem Song hat noch niemand aufgeschrieben." })}</p>
  return (
    <div className={className}>
      <div ref={box} onWheel={hold} onTouchMove={hold} onPointerDown={hold} onKeyDown={hold} tabIndex={0} role="region" aria-label={text({ en: `Lyrics of ${song.title}`, de: `Text von ${song.title}` })} className="relative h-[min(52dvh,460px)] overflow-y-auto rounded-lg [mask-image:linear-gradient(transparent,#000_12%,#000_86%,transparent)] [scrollbar-width:none]">
        <ol className="py-[18%]">
          {lines.map((entry, i) => (
            <li key={`${entry.at}-${i}`} data-line={i}>
              <button type="button" tabIndex={-1} aria-current={i === line ? "true" : undefined} onClick={() => { touched.current = 0; void act("seek", { position: entry.at }, { guess: { position: entry.at } }) }} className={cn("block w-full py-1.5 text-left text-xl font-semibold leading-snug transition-colors duration-300", i === line ? "text-foreground" : i < line ? "text-foreground/40 hover:text-foreground/80" : "text-foreground/60 hover:text-foreground/80")}>
                {entry.text}
              </button>
            </li>
          ))}
        </ol>
      </div>
      {current.value?.url && (
        <p className="mt-3 text-sm text-foreground/60">
          {text({ en: "Lyrics from", de: "Text von" })} <a href={current.value.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">{current.value.source}</a>
        </p>
      )}
    </div>
  )
}
