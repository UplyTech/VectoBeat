"use client"

/** Keys, windows and the player in the panel. */
import { useCallback, useEffect, useMemo, useState } from "react"
import { FirstSong } from "../first-song"
import { Palette } from "../palette"
import { usePlayer } from "../player-context"
import { RoomContext } from "../room-context"
import { useTransport } from "../transport"
import { defaultServerFeatureSettings } from "@/lib/server-settings"
import { soundSeenKey, typesText, pressable, type Props } from "./input"
import { Keys, ChannelQuestion } from "./window"

export function Inside({ server, servers, groups, userId, playlists, accent, light, active, onSelect, onServer, children }: Props) {
  const [dialog, setDialog] = useState<"search" | "keys" | null>(null)
  const { song, toggle, skip } = useTransport()
  const { away, asking } = usePlayer()
  const close = useCallback(() => setDialog(null), [])

  useEffect(() => {
    if (active !== "sound") return
    try {
      window.localStorage.setItem(soundSeenKey(server.id), "1")
    } catch {
      // Storage blocked: the step on the overview stays open.
    }
  }, [active, server.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setDialog((open) => (open === "search" ? null : "search"))
        return
      }
      const target = event.target as Element | null
      if (event.ctrlKey || event.metaKey || event.altKey || typesText(target) || document.querySelector('[aria-modal="true"]')) return
      if (event.key === "?") {
        event.preventDefault()
        setDialog("keys")
      } else if (event.key === "/") {
        event.preventDefault()
        setDialog("search")
      } else if (event.key === " " && !event.repeat && song && !away && !pressable(target)) {
        event.preventDefault()
        toggle()
      } else if (event.key === "ArrowRight" && event.shiftKey && !event.repeat && song && !away) {
        event.preventDefault()
        skip()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const room = useMemo(() => ({ userId, openSearch: () => setDialog("search"), openKeys: () => setDialog("keys"), light: light === "accent" ? (accent ?? defaultServerFeatureSettings.brandingAccentColor) : null }), [userId, light, accent])
  return (
    <RoomContext.Provider value={room}>
      {children}
      {dialog === "search" && <Palette groups={groups} servers={servers} playlists={playlists} onSelect={onSelect} onServer={onServer} onClose={close} />}
      {dialog === "keys" && <Keys onClose={close} />}
      {asking && <ChannelQuestion />}
      <FirstSong />
    </RoomContext.Provider>
  )
}
