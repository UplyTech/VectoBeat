"use client"

import { useEffect, useRef, useState } from "react"
import { callBot, codeOf, keyOf, type PlayerState, type Track } from "@/components/panel/use-music"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { ApiError } from "@/lib/api-client"
import type { ServerFeatureSettings } from "@/lib/server-settings"

export type PartySource = "panel" | "members"
export type Line = { at: number; text: string }
type Look = { light: ServerFeatureSettings["playerLight"]; accent: string }
export type Party = {
  song: Track | null
  paused: boolean
  next: Track[]
  waiting: number
  /** What guests may do on the page behind the QR code. Null: not known yet. */
  guests: ServerFeatureSettings["memberAccess"] | null
  /** Colour of the light if the server does not want the one of the cover. */
  light: string | null
  lines: Line[]
  /** Milliseconds into the song. */
  position: number
  /** Code of the last problem, null while everything answers. */
  problem: string | null
  ready: boolean
}

const POLL = 4000
const TICK = 250

/** Everything the party view shows, for people who manage the server and for its members. */
export function useParty(guildId: string, source: PartySource, enabled: boolean): Party {
  const request = usePanelRequest()
  const [state, setState] = useState<Pick<Party, "song" | "paused" | "next" | "waiting"> & { at: number; since: number }>()
  const [look, setLook] = useState<Look | null>(null)
  const [guests, setGuests] = useState<Party["guests"]>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [lyrics, setLyrics] = useState<{ key: string; lines: Line[] }>({ key: "", lines: [] })
  const [position, setPosition] = useState(0)
  const ask = useRef(async <R,>(_action: string): Promise<R> => Promise.reject(new Error("not ready")))
  useEffect(() => {
    ask.current = async (action) =>
      source === "panel"
        ? callBot(guildId, action)
        : (await request<{ result: any; look?: Look }>("/api/members", { method: "POST", data: { guildId, action } }).then((answer) => {
            if (answer.look) setLook((old) => (old?.light === answer.look!.light && old.accent === answer.look!.accent ? old : answer.look!))
            return answer
          })).result
  }, [guildId, source, request])

  useEffect(() => {
    if (!enabled) return
    let gone = false
    const load = async () => {
      try {
        const answer = await ask.current<PlayerState & { mayRequest?: boolean }>("state")
        if (gone) return
        setState({ song: answer.nowPlaying, paused: answer.paused, next: answer.queue.slice(0, 6), waiting: answer.queueLength, at: answer.position, since: performance.now() })
        if (source === "members") setGuests(answer.mayRequest ? "take_part" : "look")
        setProblem(null)
      } catch (failure) {
        if (!gone) setProblem(failure instanceof ApiError ? failure.message : codeOf(failure))
      }
    }
    void load()
    const poll = window.setInterval(() => document.visibilityState === "visible" && void load(), POLL)
    return () => {
      gone = true
      window.clearInterval(poll)
    }
  }, [enabled, source, guildId])

  // Members get these with the state. Everyone else may read them from the settings of the server.
  useEffect(() => {
    if (!enabled || source !== "panel") return
    request<{ settings?: Partial<ServerFeatureSettings> }>("/api/control-panel/server-settings", { data: { guildId } })
      .then(({ settings }) => {
        if (settings?.playerLight) setLook({ light: settings.playerLight, accent: settings.brandingAccentColor ?? "" })
        if (settings?.memberAccess) setGuests(settings.memberAccess)
      })
      .catch(() => undefined)
  }, [enabled, source, guildId, request])

  const key = keyOf(state?.song)
  useEffect(() => {
    if (!key) return
    let gone = false
    ask.current<{ lines: Line[] }>("lyrics")
      .then((answer) => !gone && setLyrics({ key, lines: answer.lines ?? [] }))
      .catch(() => !gone && setLyrics({ key, lines: [] }))
    return () => {
      gone = true
    }
  }, [key])

  useEffect(() => {
    if (!state?.song) return setPosition(0)
    const { song, at, since, paused } = state
    const now = () => setPosition(paused ? at : Math.min(song.duration || Infinity, at + performance.now() - since))
    now()
    if (paused || problem) return
    const tick = window.setInterval(now, TICK)
    return () => window.clearInterval(tick)
  }, [state, problem])

  return {
    song: state?.song ?? null,
    paused: state?.paused ?? false,
    next: state?.next ?? [],
    waiting: state?.waiting ?? 0,
    guests,
    light: look?.light === "accent" ? look.accent : null,
    lines: lyrics.key === key ? lyrics.lines : [],
    position,
    problem,
    ready: Boolean(state),
  }
}
