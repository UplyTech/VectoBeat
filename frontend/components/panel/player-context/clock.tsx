"use client"

/** The place in the song, counted on between two answers. */
import { useEffect, useState, type ReactNode } from "react"
import type { PlayerState } from "../use-music"
import { PositionContext } from "./context"

/** Counts on between two answers of the bot. */
export function PositionClock({ state, still, children }: { state: PlayerState | null; still: boolean; children: ReactNode }) {
  const [position, setPosition] = useState(0)
  useEffect(() => {
    if (!state) return
    const at = performance.now()
    setPosition(state.position)
    if (!state.nowPlaying || state.paused || still) return
    const end = state.nowPlaying.duration
    const tick = window.setInterval(() => setPosition(Math.min(end, state.position + performance.now() - at)), 500)
    return () => window.clearInterval(tick)
  }, [state, still])
  return <PositionContext.Provider value={position}>{children}</PositionContext.Provider>
}
