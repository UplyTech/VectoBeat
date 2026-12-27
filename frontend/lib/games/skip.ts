/**
 * The game on the "not found" page: a scratched record turns under the needle, and the player lifts
 * the needle over every scratch. Angles are turns, 0 to 1. The needle sits at 0.
 */
export type Scratch = { at: number; passed: boolean }
export type SkipGame = {
  /** How far the record has turned altogether. */
  turned: number
  /** Turns per second. */
  speed: number
  /** Where each scratch meets the needle, in `turned`. */
  scratches: Scratch[]
  /** Seconds the needle stays up, 0 when it lies on the record. */
  up: number
  jumped: number
  over: boolean
}

export const LIFT_SECONDS = 0.52
const FIRST_SPEED = 0.26
const LAST_SPEED = 0.62
const FASTER_PER_JUMP = 0.012
/** Scratches come out of the half of the record that lies behind the label. */
const AHEAD = 0.62

export const newGame = (): SkipGame => ({ turned: 0, speed: FIRST_SPEED, scratches: [{ at: 0.75, passed: false }], up: 0, jumped: 0, over: false })

export const lift = (game: SkipGame): SkipGame => (game.over || game.up > 0 ? game : { ...game, up: LIFT_SECONDS })

/** How high the needle is: 0 on the record, 1 at the top. */
export const heightOf = (game: SkipGame) => Math.sin(Math.PI * Math.min(1, game.up / LIFT_SECONDS))

export const step = (game: SkipGame, seconds: number, random: () => number = Math.random): SkipGame => {
  if (game.over) return game
  const passed = Math.min(seconds, 0.05)
  const turned = game.turned + game.speed * passed
  const high = heightOf(game) > 0.25
  let { jumped, speed } = game
  let over = false
  const scratches = game.scratches
    .map((scratch) => {
      if (scratch.passed || scratch.at > turned) return scratch
      if (high) {
        jumped += 1
        speed = Math.min(LAST_SPEED, speed + FASTER_PER_JUMP)
      } else over = true
      return { ...scratch, passed: true }
    })
    .filter((scratch) => turned - scratch.at < 1 - AHEAD)
  const last = Math.max(turned, ...scratches.map((scratch) => scratch.at))
  // The next one needs room: the needle must have come down again and the player must have seen it.
  const room = speed * (LIFT_SECONDS + 0.42)
  if (last - turned < AHEAD - room) scratches.push({ at: Math.max(turned + AHEAD, last + room * (1 + random() * 0.9)), passed: false })
  return { turned, speed, scratches, up: Math.max(0, game.up - passed), jumped, over }
}
