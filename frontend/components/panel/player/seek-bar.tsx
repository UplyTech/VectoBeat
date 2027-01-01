"use client"

/** Jumps inside a song. */
import { useState, type CSSProperties } from "react"
import { usePlayer, usePosition } from "../player-context"
import { clock } from "../use-music"
import { useText } from "@/lib/ui-language"

/** Own part of the page, because it moves twice a second. */
export function SeekBar() {
  const text = useText()
  const { state, act } = usePlayer()
  const position = usePosition()
  const [seek, setSeek] = useState<number | null>(null)
  const song = state?.nowPlaying
  const shown = song ? (seek ?? position) : 0
  const send = () => seek !== null && void act("seek", { position: seek }, { guess: { position: seek } }).then(() => setSeek(null))
  return (
    <div className="mt-6">
      <input
        type="range"
        min={0}
        max={song?.duration || 1}
        step={1000}
        value={shown}
        disabled={!song}
        aria-label={text({ en: "Position in the song", de: "Stelle im Lied" })}
        aria-valuetext={clock(shown)}
        onChange={(event) => setSeek(Number(event.target.value))}
        onPointerUp={send}
        onKeyUp={send}
        className="slider w-full"
        style={{ "--fill": `${song ? (shown / song.duration) * 100 : 0}%` } as CSSProperties}
      />
      <p className="mt-1.5 flex justify-between text-sm tabular-nums text-foreground/65">
        <span>{clock(shown)}</span>
        <span>{clock(song?.duration ?? 0)}</span>
      </p>
    </div>
  )
}
