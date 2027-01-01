/** Where the result of the last check lies. proxy.ts reads it at every request, so this file imports nothing. */
import type { Standing } from "./decision"

const KEY = Symbol.for("vectobeat.licence")
type Place = { [KEY]?: Standing }

/** Null until the first check: on the own computer, while building and in the tests nobody asks. */
export const currentStanding = (): Standing | null => (globalThis as Place)[KEY] ?? null
export const setStanding = (standing: Standing) => {
  ;(globalThis as Place)[KEY] = standing
}
