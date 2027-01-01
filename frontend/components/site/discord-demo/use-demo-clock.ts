/** Counts the seconds of the running song. */
import { type Dispatch, type RefObject, type SetStateAction, useEffect } from "react"
import { deck } from "@/lib/sound/deck"
import { inLoop } from "@/lib/sound/spin"
import { loopSeconds, type Tune } from "@/lib/sound/tunes"
import type { Entry } from "./data"

export const useDemoClock = ({ playing, asked, heard, add, elapsed, current, setElapsed }: {
  playing: boolean
  asked: RefObject<boolean>
  heard: RefObject<number>
  add: (...items: Array<Entry extends infer E ? (E extends Entry ? Omit<E, "id"> : never) : never>) => void
  elapsed: number
  current: Tune | null
  setElapsed: Dispatch<SetStateAction<number>>
}) => {
  useEffect(() => {
    if (!playing || asked.current || heard.current < 9) return
    asked.current = true
    add({ kind: "ask" })
  }, [playing, elapsed, add])

  useEffect(() => {
    if (!current || !playing) return
    const timer = window.setInterval(() => {
      heard.current += 0.5
      setElapsed(inLoop(deck.now(), loopSeconds(current)))
    }, 500)
    return () => window.clearInterval(timer)
  }, [current, playing])
}
