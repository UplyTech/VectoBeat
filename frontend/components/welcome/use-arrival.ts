/** Asks until the bot is on the server. */
import { useEffect, type Dispatch, type SetStateAction } from "react"
import type { WelcomeInfo } from "./questions"
import { readDraft, type WelcomeDraft } from "@/lib/welcome"
import { troubleOf, type Trouble } from "./trouble"
import { POLL_MS } from "./requests"

export const useArrival = ({ waiting, load, setDraft, guildId, setInfo, setTrouble, setRound, round }: {
  waiting: boolean
  load: () => Promise<WelcomeInfo>
  setDraft: Dispatch<SetStateAction<WelcomeDraft>>
  guildId: string
  setInfo: Dispatch<SetStateAction<WelcomeInfo | null>>
  setTrouble: Dispatch<SetStateAction<Trouble | null>>
  setRound: Dispatch<SetStateAction<number>>
  round: number
}) => {
  useEffect(() => {
    if (!waiting) return
    let gone = false
    const timer = window.setTimeout(
      () =>
        load().then(
          (next) => {
            if (gone) return
            setDraft(readDraft(window.localStorage, guildId))
            setInfo(next)
          },
          (error) => {
            if (gone) return
            setTrouble(troubleOf(error))
            setRound((value) => value + 1)
          },
        ),
      round === 0 ? 0 : POLL_MS,
    )
    return () => {
      gone = true
      window.clearTimeout(timer)
    }
  }, [waiting, round, load, guildId])
}
