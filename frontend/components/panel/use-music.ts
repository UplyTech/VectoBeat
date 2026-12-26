"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ApiError, apiClient } from "@/lib/api-client"
import { readSocketClientAuth } from "@/lib/socket-client-auth"
import { useText } from "@/lib/ui-language"

export type Track = { title: string; author: string; duration: number; uri?: string | null; artworkUrl?: string | null; source?: string | null; requester?: string | null; requesterName?: string | null; playedAt?: string }
export type PlayerState = {
  connected: boolean
  channelId: string | null
  channels: Array<{ id: string; name: string; listeners: number }>
  paused: boolean
  volume: number | null
  loop: "off" | "track" | "queue"
  position: number
  nowPlaying: Track | null
  queue: Track[]
  queueLength: number
}

const WORDS: Record<string, { en: string; de: string }> = {
  bot_unreachable: { en: "The bot is not answering. Try again in a moment.", de: "Der Bot antwortet nicht. Versuch es gleich noch einmal." },
  bot_not_on_server: { en: "The bot is not on this server.", de: "Der Bot ist nicht auf diesem Server." },
  not_connected: { en: "The bot is not in a voice channel. Start a song first.", de: "Der Bot ist in keinem Sprachkanal. Starte zuerst einen Song." },
  nothing_playing: { en: "Nothing is playing right now.", de: "Gerade läuft nichts." },
  no_voice_channel: { en: "Nobody is in a voice channel. Pick one below.", de: "Niemand ist in einem Sprachkanal. Wähle unten einen aus." },
  missing_permission: { en: "The bot may not join or speak in that channel.", de: "Der Bot darf diesen Kanal nicht betreten oder dort nicht sprechen." },
  nothing_found: { en: "Nothing found. Try another title or a link.", de: "Nichts gefunden. Versuch einen anderen Titel oder einen Link." },
  source_not_in_plan: { en: "This source is not part of your plan.", de: "Diese Quelle gehört nicht zu deinem Plan." },
  queue_full: { en: "The queue is full.", de: "Die Warteschlange ist voll." },
  queue_changed: { en: "The queue has moved on in the meantime. It is up to date again now.", de: "Die Warteschlange hat sich inzwischen geändert. Jetzt ist sie wieder aktuell." },
  playlist_empty: { en: "This playlist is empty.", de: "Diese Playlist ist leer." },
  invalid_name: { en: "Please use a name without a colon.", de: "Bitte nimm einen Namen ohne Doppelpunkt." },
  managers_only: { en: "Only people who manage the server can change this.", de: "Das können nur Leute ändern, die den Server verwalten." },
  skip_by_vote: { en: "On this server the listeners vote on skipping. Type /voteskip in Discord.", de: "Auf diesem Server stimmen die Zuhörer übers Überspringen ab. Tippe /voteskip in Discord." },
  skip_dj_only: { en: "Only people with a DJ role may skip on this server.", de: "Auf diesem Server dürfen nur Leute mit DJ-Rolle überspringen." },
  schedule_full: { en: "25 entries are the limit.", de: "Mehr als 25 Einträge gehen nicht." },
  schedule_incomplete: { en: "Please choose at least one day and a voice channel.", de: "Bitte wähle mindestens einen Tag und einen Sprachkanal." },
  invalid_time: { en: "Please check the time.", de: "Bitte prüfe die Uhrzeit." },
  guild_not_accessible: { en: "You no longer have access to this server.", de: "Du hast keinen Zugriff mehr auf diesen Server." },
  unauthorized: { en: "Please sign in again.", de: "Bitte melde dich neu an." },
}

const codeOf = (error: unknown) => {
  if (!(error instanceof ApiError)) return "bot_unreachable"
  return error.message
}

/** `run("skip")` sends one action to the bot. Errors come back as a readable sentence. */
export function useMusic(guildId: string) {
  const text = useText()
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(
    async <R,>(action: string, data?: Record<string, unknown>): Promise<R | null> => {
      const { token, discordId } = readSocketClientAuth()
      try {
        const answer = await apiClient<{ result: R }>("/api/control-panel/music", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ guildId, discordId, action, data }),
        })
        setError(null)
        return answer.result ?? (true as R)
      } catch (failure) {
        const code = codeOf(failure)
        setError(text(WORDS[code] ?? { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }))
        return null
      }
    },
    [guildId, text],
  )
  return { run, error, clearError: useCallback(() => setError(null), []) }
}

/** Loads one list from the bot and offers `reload`. */
export function useMusicList<R>(guildId: string, action: string, enabled = true) {
  const { run, error, clearError } = useMusic(guildId)
  const [value, setValue] = useState<R | null>(null)
  const [loading, setLoading] = useState(enabled)
  const reload = useCallback(async () => {
    const next = await run<R>(action)
    if (next !== null) setValue(next)
    setLoading(false)
  }, [run, action])
  useEffect(() => {
    if (enabled) void reload()
  }, [enabled, reload])
  return { value, setValue, loading, reload, run, error, clearError }
}

/** The player, refreshed every three seconds and counted on in between. */
export function usePlayer(guildId: string) {
  const { value: state, setValue, loading, reload, run, error, clearError } = useMusicList<PlayerState>(guildId, "state")
  const [position, setPosition] = useState(0)
  const base = useRef({ at: 0, position: 0 })

  useEffect(() => {
    if (!state) return
    base.current = { at: performance.now(), position: state.position }
    setPosition(state.position)
  }, [state])
  useEffect(() => {
    const poll = window.setInterval(() => document.visibilityState === "visible" && void reload(), 3000)
    return () => window.clearInterval(poll)
  }, [reload])
  useEffect(() => {
    if (!state?.nowPlaying || state.paused) return
    const end = state.nowPlaying.duration
    const tick = window.setInterval(() => setPosition(Math.min(end, base.current.position + performance.now() - base.current.at)), 500)
    return () => window.clearInterval(tick)
  }, [state])

  const act = useCallback(
    async (action: string, data?: Record<string, unknown>, guess?: Partial<PlayerState>) => {
      if (guess) setValue((old) => (old ? { ...old, ...guess } : old))
      const answer = await run(action, data)
      await reload()
      return answer
    },
    [run, reload, setValue],
  )
  return { state, position, loading, act, error, clearError }
}

export const clock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, "0")
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`
}
