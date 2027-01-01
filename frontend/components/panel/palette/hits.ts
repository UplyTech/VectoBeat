/** What can be found. */
import type { ReactNode } from "react"

export type Hit = { id: string; name: string; note?: string; picture: ReactNode; run: () => void }

/** Which page shows a group of settings. */
export const PAGE_OF: Record<string, string> = { streaming: "sound", queue: "sound", members: "dj", region: "region", branding: "look", automation: "automation", itself: "automation", security: "automation", analytics: "data", webhooks: "data" }

/** Settings that are not part of the shared list. */
export const MORE_SETTINGS = [
  { field: "start-volume", view: "sound", label: { en: "Volume at the start", de: "Lautstärke zu Beginn" } },
  { field: "home-channel", view: "sound", label: { en: "Usual voice channel", de: "Üblicher Sprachkanal" } },
  { field: "right-addMode", view: "dj", label: { en: "Add songs", de: "Lieder hinzufügen" } },
  { field: "right-skipMode", view: "dj", label: { en: "Skip songs", de: "Lieder überspringen" } },
  { field: "right-sortMode", view: "dj", label: { en: "Sort the queue", de: "Warteschlange sortieren" } },
]

export const PER_KIND = 5
export const plain = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
