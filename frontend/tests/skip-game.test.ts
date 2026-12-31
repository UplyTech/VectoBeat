import assert from "node:assert/strict"
import test from "node:test"
import { heightOf, lift, LIFT_SECONDS, newGame, step } from "@/lib/games/skip"

const FRAME = 1 / 60

test("without a jump the first scratch ends the game", () => {
  let game = newGame()
  for (let i = 0; i < 600 && !game.over; i += 1) game = step(game, FRAME, () => 0)
  assert.ok(game.over)
  assert.equal(game.jumped, 0)
  assert.equal(step(game, FRAME), game)
  assert.equal(lift(game), game)
})

test("whoever lifts in time gets over every scratch, also at full speed and with the tightest gaps", () => {
  for (const luck of [0, 0.5, 1]) {
    let game = newGame()
    for (let i = 0; i < 60 * 120; i += 1) {
      const next = game.scratches.find((scratch) => !scratch.passed)
      if (next && (next.at - game.turned) / game.speed < LIFT_SECONDS / 2) game = lift(game)
      game = step(game, FRAME, () => luck)
    }
    assert.ok(!game.over && game.jumped > 40, `luck ${luck}: ${game.jumped}`)
    assert.ok(game.speed <= 0.62)
  }
})

test("a second press in the air changes nothing, and a long pause does not skip ahead", () => {
  const up = step(lift(newGame()), 0.1, () => 0)
  assert.equal(lift(up), up)
  assert.ok(heightOf(up) > 0)
  assert.ok(step(newGame(), 5, () => 0).turned < 0.02)
})

test("new scratches never appear in front of the needle", () => {
  let game = newGame()
  for (let i = 0; i < 2000; i += 1) {
    const before = game.scratches.length
    game = step({ ...game, over: false }, FRAME, () => 0.3)
    const fresh = game.scratches.slice(before).filter((scratch) => !scratch.passed)
    assert.ok(fresh.every((scratch) => scratch.at - game.turned > 0.5))
  }
})
