/** The pictures and when they come. */

export type SkullMood = "auto" | "look" | "nod" | "sleep" | "oops" | "search" | "happy"

export const COLUMNS = 5
export const AHEAD = 7

/** Without music there are 112 beats a minute. */
export const BEAT = 60_000 / 112

export const BREATH = 1100
export const IDLE = 12_000

export const src = (name: string) => `/3d/skull-${name}.webp`
const series = (name: string, count: number) => Array.from({ length: count }, (_, i) => `${name}-${String(i).padStart(2, "0")}`)
export const LOOK = series("look", 15)
export const NOD = series("nod", 8)
export const SLEEP = series("sleep", 4)

/** What each mood needs, most urgent first. */
export const NEEDS: Record<SkullMood, string[][]> = {
  auto: [SLEEP, [...LOOK, "blink"], NOD],
  look: [[...LOOK, "blink"]],
  nod: [NOD],
  sleep: [SLEEP],
  oops: [["oops"]],
  search: [["search"]],
  happy: [["happy"]],
}

export const clamp = (value: number) => Math.min(1, Math.max(-1, value))
