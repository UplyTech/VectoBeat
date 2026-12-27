"use client"

import { useEffect, useState } from "react"
import { callBot, type PlayerState } from "./use-music"

const POLL = 20_000
/** More servers than this are not asked, the page would only be waiting. */
const MOST = 12

/** Title of the current song per server: null if nothing plays, missing as long as the bot has not answered. */
export function usePlayingEverywhere(ids: string[]) {
  const [playing, setPlaying] = useState<Record<string, string | null>>({})
  const wanted = ids.slice(0, MOST).join(",")
  useEffect(() => {
    if (!wanted) return
    let stale = false
    const look = () => {
      if (document.visibilityState !== "visible") return
      for (const id of wanted.split(",")) {
        callBot<PlayerState>(id, "state").then(
          (state) => !stale && setPlaying((old) => ({ ...old, [id]: state?.nowPlaying?.title ?? null })),
          // Better no line than an old song.
          () => !stale && setPlaying(({ [id]: _gone, ...rest }) => rest),
        )
      }
    }
    look()
    const poll = window.setInterval(look, POLL)
    return () => {
      stale = true
      window.clearInterval(poll)
    }
  }, [wanted])
  return playing
}
