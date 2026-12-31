"use client"

import { useEffect, useRef, useState } from "react"
import { callBot, codeOf, type Track } from "./use-music"

export type Found = { kind: "songs"; songs: Track[] } | { kind: "playlist"; name: string; count: number; duration: number; songs: Track[] }

const WAIT = 300
const SHORTEST = 2

/** Asks the bot while somebody types. `now()` does not wait for the pause in typing. */
export function useSongSearch(guildId: string, query: string) {
  const [found, setFound] = useState<{ query: string; answer: Found | null; code?: string } | null>(null)
  const [hurry, setHurry] = useState("")
  const latest = useRef("")
  const wanted = query.trim()
  const enough = wanted.length >= SHORTEST

  useEffect(() => {
    latest.current = wanted
    if (wanted.length < SHORTEST) return
    const isLink = /^https?:\/\/\S+$/.test(wanted)
    const timer = window.setTimeout(
      () => {
        callBot<Found>(guildId, "search", { query: wanted })
          .then((answer) => latest.current === wanted && setFound({ query: wanted, answer }))
          .catch((error) => latest.current === wanted && setFound({ query: wanted, answer: null, code: codeOf(error) }))
      },
      isLink || hurry === wanted ? 0 : WAIT,
    )
    return () => window.clearTimeout(timer)
  }, [guildId, wanted, hurry])

  const current = enough && found?.query === wanted
  return {
    /** While the next answer is on its way the old one stays, so the list does not flicker. */
    answer: enough ? (found?.answer ?? null) : null,
    code: current ? found?.code : undefined,
    searching: enough && !current,
    now: () => setHurry(wanted),
  }
}

/** What `play` needs to find exactly this song again. */
export const queryFor = (song: Track) => song.uri || `${song.title} ${song.author}`.trim()
