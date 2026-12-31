"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useUndo } from "./undo"
import { callBot, codeOf, useBotWords } from "./use-music"

type Options = { data?: Record<string, unknown>; enabled?: boolean; /** Ask again after so many seconds while the page is visible. */ every?: number }

/** Loads one thing from the bot and keeps the old value while the next one is on its way. */
export function useBot<R>(guildId: string, action: string, { data, enabled = true, every }: Options = {}) {
  const words = useBotWords()
  const [value, setValue] = useState<R | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(enabled)
  const latest = useRef(0)
  const asked = JSON.stringify(data ?? {})

  const reload = useCallback(async () => {
    latest.current += 1
    const turn = latest.current
    setLoading(true)
    try {
      const answer = await callBot<R>(guildId, action, JSON.parse(asked) as Record<string, unknown>)
      if (turn !== latest.current) return
      setValue(answer)
      setError(null)
    } catch (failure) {
      if (turn === latest.current) setError(words(codeOf(failure)))
    } finally {
      if (turn === latest.current) setLoading(false)
    }
  }, [guildId, action, asked, words])

  useEffect(() => {
    if (enabled) void reload()
  }, [enabled, reload])
  useEffect(() => {
    if (!enabled || !every) return
    const timer = window.setInterval(() => document.visibilityState === "visible" && void reload(), every * 1000)
    return () => window.clearInterval(timer)
  }, [enabled, every, reload])

  return { value, setValue, error, loading, reload }
}

/** Changes something. A failure is said at the bottom of the page, and the answer is then null. */
export function useBotAction(guildId: string) {
  const words = useBotWords()
  const { say, complain } = useUndo()
  const run = useCallback(
    async <R,>(action: string, data?: Record<string, unknown>): Promise<R | null> => {
      try {
        return await callBot<R>(guildId, action, data)
      } catch (failure) {
        complain(words(codeOf(failure)))
        return null
      }
    },
    [guildId, words, complain],
  )
  return useMemo(() => ({ run, say, complain }), [run, say, complain])
}
