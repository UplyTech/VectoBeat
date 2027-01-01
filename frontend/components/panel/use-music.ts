"use client"

import { useCallback, useEffect, useState } from "react"
import { ApiError, apiClient } from "@/lib/api-client"
import { readSocketClientAuth } from "@/lib/socket-client-auth"
import { useText } from "@/lib/ui-language"
import { LIBRARY_WORDS } from "./library-words"

export type Track = { title: string; author: string; duration: number; uri?: string | null; artworkUrl?: string | null; source?: string | null; requester?: string | null; requesterName?: string | null; playedAt?: string }
/** Tells two songs apart, also when their pictures arrive later. */
export const keyOf = (song: Track | null | undefined) => (song ? `${song.title}|${song.author}|${song.duration}` : "")
export type Listener = { id: string; name: string | null; avatar: string | null }
export type RecordLabel = "cover" | "logo" | "server"
export type Sound = "off" | "bass" | "voice" | "night"
/** One of the bots that can play here at the same time. Number 1 is VectoBeat itself. */
export type BotRow = { number: number; name: string; onServer: boolean; invite: string | null; channelId: string | null; song: string | null; paused: boolean; /** Comes with Pro and does not play at the moment. */ locked?: boolean }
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
  /* Missing while an older bot is running. */
  listeners?: Listener[]
  label?: RecordLabel
  sound?: Sound
  volumeChosen?: boolean
  /** For one day after the very first song of a server. */
  firstSong?: { title: string; at: number } | null
  /** Empty if there are no further bots. */
  players?: BotRow[]
}

const WORDS: Record<string, { en: string; de: string }> = {
  ...LIBRARY_WORDS,
  bot_unreachable: { en: "The bot is not answering. Try again in a moment.", de: "Der Bot antwortet nicht. Versuch es gleich noch einmal." },
  bot_not_on_server: { en: "The bot is not on this server.", de: "Der Bot ist nicht auf diesem Server." },
  local_mode: { en: "This copy of VectoBeat has no licence and only plays on one server.", de: "Diese Kopie von VectoBeat hat keine Lizenz und spielt nur auf einem Server." },
  extra_bot_gone: { en: "This bot is not here right now. You see VectoBeat again.", de: "Dieser Bot ist gerade nicht da. Du siehst wieder VectoBeat." },
  not_connected: { en: "The bot is not in a voice channel. Start a song first.", de: "Der Bot ist in keinem Sprachkanal. Starte zuerst ein Lied." },
  nothing_playing: { en: "Nothing is playing right now.", de: "Gerade läuft nichts." },
  no_voice_channel: { en: "Nobody is in a voice channel.", de: "Niemand ist in einem Sprachkanal." },
  channel_missing: { en: "This voice channel no longer exists.", de: "Diesen Sprachkanal gibt es nicht mehr." },
  too_fast: { en: "That was very fast. Wait a few seconds.", de: "Das war sehr schnell. Warte ein paar Sekunden." },
  undo_gone: { en: "That can no longer be undone.", de: "Das lässt sich nicht mehr rückgängig machen." },
  unknown_action: { en: "The bot can do this after its next update.", de: "Das kann der Bot nach seinem nächsten Update." },
  missing_permission: { en: "The bot may not join or speak in that channel.", de: "Der Bot darf diesen Kanal nicht betreten oder dort nicht sprechen." },
  nothing_found: { en: "Nothing found. Try another title or a link.", de: "Nichts gefunden. Versuch einen anderen Titel oder einen Link." },
  youtube_off: { en: "Nothing is played from YouTube at the moment. Search for the title or take a link from SoundCloud.", de: "Von YouTube wird gerade nichts gespielt. Such nach dem Titel oder nimm einen Link von SoundCloud." },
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
  rules_full: { en: "20 rules are the limit.", de: "Mehr als 20 Regeln gehen nicht." },
  rule_incomplete: { en: "Please complete the rule first.", de: "Bitte mach die Regel erst fertig." },
  guild_not_accessible: { en: "You no longer have access to this server.", de: "Du hast keinen Zugriff mehr auf diesen Server." },
  unauthorized: { en: "Please sign in again.", de: "Bitte melde dich neu an." },
}

export const codeOf = (error: unknown) => (error instanceof ApiError ? error.message : "bot_unreachable")

/** Turns the code of an error into a sentence. */
export function useBotWords() {
  const text = useText()
  return useCallback((code: string) => text(WORDS[code] ?? { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }), [text])
}

const chosenBots = new Map<string, number>()
/** From now on everything goes to this bot. 1 is VectoBeat itself. */
export const chooseBot = (guildId: string, number: number) => void chosenBots.set(guildId, number)

/** Sends one action to the bot. Throws, and `codeOf` names the reason. */
export const callBot = async <R,>(guildId: string, action: string, data?: Record<string, unknown>): Promise<R> => {
  const { token, discordId } = readSocketClientAuth()
  const answer = await apiClient<{ result: R }>("/api/control-panel/music", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ guildId, discordId, action, data: (chosenBots.get(guildId) ?? 1) > 1 ? { ...data, player: chosenBots.get(guildId) } : data }),
  })
  return answer.result ?? (true as R)
}

/** `run("skip")` sends one action to the bot. Errors come back as a readable sentence. */
export function useMusic(guildId: string) {
  const words = useBotWords()
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(
    async <R,>(action: string, data?: Record<string, unknown>): Promise<R | null> => {
      try {
        const result = await callBot<R>(guildId, action, data)
        setError(null)
        return result
      } catch (failure) {
        setError(words(codeOf(failure)))
        return null
      }
    },
    [guildId, words],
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

export const clock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, "0")
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`
}
