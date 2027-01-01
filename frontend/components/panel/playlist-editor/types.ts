/** What a playlist is made of. */
import type { Track } from "../use-music"

export type Song = Track & { id: string }
export type Change = { what: "created" | "added" | "removed" | "moved" | "renamed" | "imported" | "evening" | "restored"; count: number; title: string; name: string | null; at: string }
export type Playlist = { name: string; title: string; count: number; duration: number; tracks: Song[]; change: Change | null; linked: boolean }

export const PAGE = 100
