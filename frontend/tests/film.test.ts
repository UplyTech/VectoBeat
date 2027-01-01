import test from "node:test"
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { FILM_LENGTHS } from "@/lib/film"
import { chooseLessMotion, lessMotionChosen, LESS_MOTION_KEY } from "@/lib/motion"

test("every film that is offered exists", () => {
  for (const code of Object.keys(FILM_LENGTHS)) assert.ok(existsSync(`public/film/vectobeat-${code}.mp4`), code)
  assert.ok(existsSync("public/film/poster.webp"))
})

test("the switch for less motion is kept in the browser and can be undone", (t) => {
  const kept = new Map<string, string>()
  const dataset: Record<string, string> = {}
  const before = { window: globalThis.window, document: globalThis.document }
  t.after(() => Object.assign(globalThis, before))
  Object.assign(globalThis, {
    document: { documentElement: { dataset } },
    window: { dispatchEvent: () => true, localStorage: { setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) } },
  })
  chooseLessMotion(true)
  assert.equal(lessMotionChosen(), true)
  assert.equal(kept.get(LESS_MOTION_KEY), "1")
  chooseLessMotion(false)
  assert.equal(lessMotionChosen(), false)
  assert.equal(kept.size, 0)
})
