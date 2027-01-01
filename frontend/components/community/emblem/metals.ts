/** Colours of the emblems. */
import type { Motif } from "@/lib/community/achievements"

export type Metal = "bronze" | "silver" | "gold" | "platinum"

export const METALS: Record<Metal, { light: string; middle: string; dark: string; ink: string }> = {
  bronze: { light: "#f3bd8d", middle: "#b56b34", dark: "#6b3412", ink: "#2b1205" },
  silver: { light: "#f7f9fb", middle: "#a4adb9", dark: "#545c68", ink: "#1b1f25" },
  gold: { light: "#ffeeb0", middle: "#e3a51f", dark: "#8b5806", ink: "#2c1a02" },
  platinum: { light: "#ffffff", middle: "#c3d0ea", dark: "#6a63b0", ink: "#22124f" },
}

/** Ground colours, so that two of a kind do not look the same. */
export const ENAMEL = ["#ff8a1e", "#7a45e0", "#d63b52", "#1f8f86", "#e0569b", "#3e6fe0", "#c98a12", "#6aa53a", "#b04be0"]

export const FABRIC = ["#e8740c", "#5a2cb8", "#a82440", "#1d6d73", "#2e4fa8", "#8a5a12"]
export const colourOf = (list: string[], motif: Motif) => list[[...motif].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 3) % list.length]

export type Parts = { id: string; metal: Metal | null; motif: Motif; secret: boolean }
