"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { Socket } from "socket.io-client"
import { useUndo } from "./undo"
import { callBot, chooseBot, codeOf, useBotWords, type PlayerState } from "./use-music"
import { useText } from "@/lib/ui-language"
import { PlayerContext, type Player, type Act } from "./player-context/context"
import { usePlayerLoad } from "./player-context/use-player-load"
import { PositionClock } from "./player-context/clock"

export { usePlayer, usePosition } from "./player-context/context"
export type { Act } from "./player-context/context"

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

  const { reload, pickBot } = usePlayerLoad({
    changes, guildId, setState, setAway, setProblem, setLastAnswer, stored,
    setBot, complain, words, setLoading, running, away, socket,
  })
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
