/** Small helpers for keys and colours. */
import type { CSSProperties, ReactNode } from "react"
import type { Socket } from "socket.io-client"
import { readableAccent } from "../accent"
import type { PanelServer } from "../server-switch"
import type { PanelGroup } from "../shell"
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"

export type Props = {
  server: PanelServer
  servers: PanelServer[]
  groups: PanelGroup[]
  userId: string
  socket: Socket | null
  /** From Starter on a server may choose its own colour. */
  accent: string | null
  /** Where the light in the player comes from. */
  light: ServerFeatureSettings["playerLight"]
  playlists: boolean
  active: string
  onSelect: (_view: string) => void
  onServer: (_id: string) => void
  children: ReactNode
}

/** The main button keeps its gradient. Active items, sliders and the focus ring take the colour of the server. */
export const accentStyle = (colour: string | null) => {
  const chosen = colour && colour.toLowerCase() !== defaultServerFeatureSettings.brandingAccentColor.toLowerCase() ? readableAccent(colour) : null
  if (!chosen) return undefined
  return { "--primary": chosen.accent, "--primary-foreground": chosen.ink, "--accent": chosen.accent, "--ring": chosen.accent, "--slider-from": chosen.accent, "--slider-to": chosen.accent } as CSSProperties
}

export const soundSeenKey = (guildId: string) => `panel_sound_seen_${guildId}`

export const typesText = (element: Element | null) => Boolean(element?.closest('input, textarea, select, [contenteditable="true"]'))
export const pressable = (element: Element | null) => Boolean(element?.closest('button, a, summary, [role="switch"], [tabindex="0"]'))
