"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { Socket } from "socket.io-client"
import { useUndo } from "./undo"
import { usePanelRequest } from "./use-panel-request"
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"
import { bindGuildRoom } from "@/lib/socket-client-auth"
import { useText } from "@/lib/ui-language"

type Settings = ServerFeatureSettings
type Problem = "load" | "save" | null
type Saved = { id: number; back: Partial<Settings> | null }
const PATH = "/api/control-panel/server-settings"

/** Settings of one server. Every change is shown at once, saved in order, and can be taken back. */
export function useServerSettings(guildId: string | null, enabled: boolean, socket: Socket | null) {
  const request = usePanelRequest()
  const [settings, setSettings] = useState<Settings>(defaultServerFeatureSettings)
  const [loading, setLoading] = useState(true)
  const [problem, setProblem] = useState<Problem>(null)
  const [paused, setPaused] = useState(false)
  const [saved, setSaved] = useState<Saved | null>(null)
  const latest = useRef(settings)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const waiting = useRef(0)

  const show = useCallback((next: Partial<Settings>) => {
    latest.current = { ...latest.current, ...next }
    setSettings(latest.current)
  }, [])

  useEffect(() => {
    if (!guildId || !enabled) return
    let stale = false
    setLoading(true)
    setProblem(null)
    setSaved(null)
    request<{ settings?: Partial<Settings> }>(PATH, { data: { guildId } })
      .then((answer) => !stale && show({ ...defaultServerFeatureSettings, ...answer.settings }))
      .catch(() => !stale && setProblem("load"))
      .finally(() => !stale && setLoading(false))
    return () => {
      stale = true
    }
  }, [guildId, enabled, request, show])

  useEffect(() => {
    if (!socket || !guildId || !enabled) return
    const update = (payload: { guildId?: string; settings?: Partial<Settings> }) => {
      // While something is being saved, its own answer is newer.
      if (payload?.guildId === guildId && !waiting.current) show({ ...defaultServerFeatureSettings, ...payload.settings })
    }
    socket.on("server-settings:update", update)
    const leave = bindGuildRoom(socket, "settings", guildId, { onJoined: () => setPaused(false), onNoAccess: () => setPaused(true) })
    return () => {
      socket.off("server-settings:update", update)
      leave()
    }
  }, [socket, guildId, enabled, show])

  const save = useCallback(
    (updates: Partial<Settings>, undoable: boolean) => {
      if (!guildId) return
      const before = latest.current
      show(updates)
      setProblem(null)
      waiting.current += 1
      queue.current = queue.current.then(async () => {
        try {
          const answer = await request<{ settings: Settings }>(PATH, { method: "PUT", data: { guildId, settings: updates } })
          waiting.current -= 1
          if (!waiting.current) show(answer.settings)
          // The server may have changed more than was asked for, for example the address when events are switched off.
          const changed = (Object.keys(defaultServerFeatureSettings) as Array<keyof Settings>).filter((key) => key !== "apiTokens" && JSON.stringify(before[key]) !== JSON.stringify(answer.settings[key]))
          if (changed.length) setSaved({ id: Date.now(), back: undoable ? (Object.fromEntries(changed.map((key) => [key, before[key]])) as Partial<Settings>) : null })
        } catch {
          waiting.current -= 1
          show(Object.fromEntries(Object.keys(updates).map((key) => [key, before[key as keyof Settings]])) as Partial<Settings>)
          setProblem("save")
        }
      })
    },
    [guildId, request, show],
  )
  const change = useCallback((updates: Partial<Settings>) => save(updates, true), [save])
  const goBack = useCallback((back: Partial<Settings>) => save(back, false), [save])

  return { settings, loading, problem, paused, saved, change, goBack, adopt: show }
}

export type ServerSettingsState = ReturnType<typeof useServerSettings>

/** Says "Saved" with a way back. Has to stand inside the panel, where the confirmations appear. */
export function SavedNote({ state }: { state: ServerSettingsState }) {
  const text = useText()
  const { say } = useUndo()
  const { saved, goBack } = state
  const told = useRef(0)
  useEffect(() => {
    if (!saved || saved.id === told.current) return
    told.current = saved.id
    const { back } = saved
    if (back) say(text({ en: "Saved.", de: "Gespeichert." }), () => goBack(back))
    else say(text({ en: "Back to how it was.", de: "Wieder wie vorher." }))
  }, [saved, say, goBack, text])
  return null
}
