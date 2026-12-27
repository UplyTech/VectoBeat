/** 33 1/3 turns a minute. */
export const SECONDS_PER_TURN = 1.8
const TURN = Math.PI * 2

/** The way from one angle to the next, the short way round. In radians. */
export const turnBetween = (from: number, to: number) => {
  const way = (to - from) % TURN
  return way > Math.PI ? way - TURN : way < -Math.PI ? way + TURN : way
}
export const secondsOf = (angle: number) => (angle / TURN) * SECONDS_PER_TURN
export const degreesAt = (seconds: number) => ((seconds / SECONDS_PER_TURN) * 360) % 360

/** Position inside the loop, also for a record that was turned back beyond its start. */
export const inLoop = (seconds: number, loop: number) => ((seconds % loop) + loop) % loop
