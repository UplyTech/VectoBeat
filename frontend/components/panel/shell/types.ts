/** What the menu is made of. */
import type { ReactNode } from "react"
import { Disc3, LayoutDashboard, ListMusic, type LucideIcon } from "lucide-react"

export type PanelItem = { id: string; label: string; Icon: LucideIcon; locked?: boolean; badge?: ReactNode }
export type PanelGroup = { label: string; items: PanelItem[] }
export type User = { name?: string | null; avatarUrl?: string | null }

export const COLLAPSED_KEY = "panel_sidebar_collapsed"

/** Pages in reach of the thumb. Everything else is behind "More". */
export const BAR = [
  { id: "start", label: { en: "Overview", de: "Übersicht" }, Icon: LayoutDashboard },
  { id: "player", label: { en: "Player", de: "Player" }, Icon: Disc3 },
  { id: "playlists", label: { en: "Playlists", de: "Playlists" }, Icon: ListMusic },
]
