/** Asks the bot what is playing. */
import { useCallback, useEffect, type RefObject, type Dispatch, type SetStateAction } from "react"
import type { Socket } from "socket.io-client"
import { callBot, chooseBot, codeOf, type PlayerState } from "../use-music"
import { bindGuildRoom } from "@/lib/socket-client-auth"

const POLL = 3000
const POLL_AWAY = 10_000
const STORE_EVERY = 30_000
const storeKey = (guildId: string) => `panel_state_${guildId}`

export const usePlayerLoad = ({
  changes, guildId, setState, setAway, setProblem, setLastAnswer, stored, setBot, complain,
  words, setLoading, running, away, socket,
}: {
  changes: RefObject<number>
  guildId: string
  setState: Dispatch<SetStateAction<PlayerState | null>>
  setAway: Dispatch<SetStateAction<boolean>>
  setProblem: Dispatch<SetStateAction<string | null>>
  setLastAnswer: Dispatch<SetStateAction<Date | null>>
  stored: RefObject<{ at: number; song: string; }>
  setBot: Dispatch<SetStateAction<number>>
  complain: (message: string) => void
  words: (code: string) => string
  setLoading: Dispatch<SetStateAction<boolean>>
  running: RefObject<Promise<void> | null>
  away: boolean
  socket: Socket | null | undefined
}) => {
  const load = useCallback(async () => {
    const started = changes.current
    try {
      const next = await callBot<PlayerState>(guildId, "state")
      // Somebody pressed a button in the meantime, so this answer is already old.
      if (started !== changes.current) return
      const now = Date.now()
      setState(next)
      setAway(false)
      setProblem(null)
      setLastAnswer(new Date(now))
      const song = next.nowPlaying?.title ?? ""
      if (song !== stored.current.song || now - stored.current.at > STORE_EVERY) {
        stored.current = { at: now, song }
        try {
          window.sessionStorage.setItem(storeKey(guildId), JSON.stringify({ at: now, state: { ...next, queue: next.queue.slice(0, 30) } }))
        } catch {
          // Storage blocked: after a reload there is no last state.
        }
      }
    } catch (failure) {
      const code = codeOf(failure)
      if (code === "extra_bot_gone") {
        chooseBot(guildId, 1)
        setBot(1)
        return complain(words(code))
      }
      if (code !== "bot_unreachable") return setProblem(words(code))
      setAway(true)
      if (stored.current.at) return
      try {
        const saved = JSON.parse(window.sessionStorage.getItem(storeKey(guildId)) ?? "null")
        if (!saved?.state) return
        stored.current.at = saved.at
        setState(saved.state)
        setLastAnswer(new Date(saved.at))
      } catch {
        // Nothing usable stored.
      }
    } finally {
      setLoading(false)
    }
  }, [guildId, words, complain])
  /** Never two questions at once: a slow bot would only get slower. */
  const reload = useCallback(() => (running.current ??= load().finally(() => (running.current = null))), [load])

  useEffect(() => {
    void reload()
    const poll = window.setInterval(() => document.visibilityState === "visible" && void reload(), away ? POLL_AWAY : POLL)
    const seen = () => document.visibilityState === "visible" && void reload()
    document.addEventListener("visibilitychange", seen)
    return () => {
      window.clearInterval(poll)
      document.removeEventListener("visibilitychange", seen)
    }
  }, [reload, away])

  // Changes from Discord or from other people who have this page open arrive at once.
  useEffect(() => {
    if (!socket) return
    let timer = 0
    const changed = (snapshot: { guildId?: string }) => {
      if (snapshot?.guildId !== guildId || timer) return
      timer = window.setTimeout(() => {
        timer = 0
        void reload()
      }, 200)
    }
    socket.on("queue:update", changed)
    const leave = bindGuildRoom(socket, "queue", guildId)
    return () => {
      window.clearTimeout(timer)
      socket.off("queue:update", changed)
      leave()
    }
  }, [socket, guildId, reload])

  const pickBot = useCallback(
    (number: number) => {
      chooseBot(guildId, number)
      setBot(number)
      changes.current += 1
      void Promise.resolve(running.current).then(reload)
    },
    [guildId, reload],
  )

  return { reload, pickBot }
}
