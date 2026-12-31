"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { Socket } from "socket.io-client"
import { useUndo } from "./undo"
import { callBot, chooseBot, codeOf, useBotWords, type PlayerState } from "./use-music"
import { bindGuildRoom } from "@/lib/socket-client-auth"
import { useText } from "@/lib/ui-language"

type Data = Record<string, unknown>
type Extra<R> = {
  /** What the player looks like if it works. Shown at once. */
  guess?: Partial<PlayerState>
  /** Confirmation. Changes of the queue get an undo button by themselves. */
  done?: string | ((_result: R) => string)
}
export type Act = <R = unknown>(_action: string, _data?: Data, _extra?: Extra<R>) => Promise<R | null>
type Player = {
  guildId: string
  state: PlayerState | null
  /** True until the bot has answered for the first time. */
  loading: boolean
  /** The bot does not answer. `state` is the last thing it said. */
  away: boolean
  lastAnswer: Date | null
  /** Why there is nothing to show, for example no access. */
  problem: string | null
  act: Act
  /** The bot whose player is shown, if several play on this server. */
  bot: number
  pickBot: (_number: number) => void
  /** An action that waits for a voice channel, because nobody is in one. */
  asking: { action: string; data?: Data; extra?: Extra<any> } | null
  answer: (_channelId: string | null) => void
}

const PlayerContext = createContext<Player | null>(null)
const PositionContext = createContext(0)

const POLL = 3000
const POLL_AWAY = 10_000
const STORE_EVERY = 30_000
const storeKey = (guildId: string) => `panel_state_${guildId}`

export function usePlayer() {
  const player = useContext(PlayerContext)
  if (!player) throw new Error("usePlayer needs a PlayerProvider")
  return player
}
/** Where the song is right now, in milliseconds. Changes twice a second, so only small parts should use it. */
export const usePosition = () => useContext(PositionContext)

/** The one place that asks the bot what is playing. Every part of the panel reads from here. */
export function PlayerProvider({ guildId, socket, children }: { guildId: string; socket?: Socket | null; children: ReactNode }) {
  const text = useText()
  const words = useBotWords()
  const { say, complain } = useUndo()
  const [state, setState] = useState<PlayerState | null>(null)
  const [loading, setLoading] = useState(true)
  const [away, setAway] = useState(false)
  const [lastAnswer, setLastAnswer] = useState<Date | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [bot, setBot] = useState(1)
  const [asking, setAsking] = useState<Player["asking"]>(null)
  const changes = useRef(0)
  const running = useRef<Promise<void> | null>(null)
  const stored = useRef({ at: 0, song: "" })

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
  // Another page of the panel begins with VectoBeat itself again.
  useEffect(() => () => chooseBot(guildId, 1), [guildId])

  const act = useCallback<Act>(
    async (action, data, extra) => {
      changes.current += 1
      if (extra?.guess) setState((old) => (old ? { ...old, ...extra.guess } : old))
      let result = null
      try {
        result = await callBot<any>(guildId, action, data)
        const undo = (result as { undo?: string }).undo
        if (extra?.done) {
          say(typeof extra.done === "function" ? extra.done(result) : extra.done, undo ? () => void act("restore", { undo }, { done: text({ en: "Everything is back", de: "Alles ist wieder da" }) }) : undefined)
        }
      } catch (failure) {
        const code = codeOf(failure)
        if (code === "no_voice_channel") setAsking({ action, data, extra })
        else complain(words(code))
        if (code === "bot_unreachable") setAway(true)
      }
      changes.current += 1
      await running.current
      await reload()
      return result
    },
    [guildId, reload, say, complain, text, words],
  )
  const answer = useCallback(
    (channelId: string | null) => {
      setAsking(null)
      if (asking && channelId) void act(asking.action, { ...asking.data, channelId }, asking.extra)
    },
    [asking, act],
  )

  const value = useMemo(() => ({ guildId, state, loading, away, lastAnswer, problem, act, bot, pickBot, asking, answer }), [guildId, state, loading, away, lastAnswer, problem, act, bot, pickBot, asking, answer])
  return (
    <PlayerContext.Provider value={value}>
      <PositionClock state={state} still={away}>
        {children}
      </PositionClock>
    </PlayerContext.Provider>
  )
}

/** Counts on between two answers of the bot. */
function PositionClock({ state, still, children }: { state: PlayerState | null; still: boolean; children: ReactNode }) {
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
