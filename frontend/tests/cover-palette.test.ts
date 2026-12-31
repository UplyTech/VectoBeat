import assert from "node:assert/strict"
import test from "node:test"
import { paletteOf } from "@/lib/cover-palette"

const picture = (...parts: Array<[number, number, number, number]>) => parts.flatMap(([r, g, b, times]) => Array.from({ length: times }, () => [r, g, b, 255]).flat())

test("the strongest colours come first, similar ones count once", () => {
  assert.deepEqual(paletteOf(picture([230, 40, 30, 50], [225, 45, 35, 40], [20, 60, 220, 30], [240, 200, 20, 10])).length, 3)
  assert.match(paletteOf(picture([230, 40, 30, 50], [20, 60, 220, 30]))[0], /^rgb\(230 40 30\)$/)
})

test("grey, black and white covers have no coloured light", () => {
  assert.deepEqual(paletteOf(picture([0, 0, 0, 40], [255, 255, 255, 40], [120, 121, 119, 40])), [])
})

test("a dark cover still gives light that can be seen", () => {
  const [colour] = paletteOf(picture([60, 10, 70, 40]))
  assert.ok(Math.max(...colour.match(/\d+/g)!.map(Number)) >= 200, colour)
})
