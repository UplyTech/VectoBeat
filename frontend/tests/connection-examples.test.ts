import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import test from "node:test"
import { HOME_ASSISTANT, STREAM_DECK } from "../lib/connections/examples"

test("the examples in the panel and in docs/examples are the same", () => {
  assert.equal(readFileSync("../docs/examples/home-assistant.yaml", "utf8"), HOME_ASSISTANT)
  assert.equal(readFileSync("../docs/examples/stream-deck.txt", "utf8"), STREAM_DECK)
})

test("every address in the examples exists in the API", () => {
  const paths = [...`${HOME_ASSISTANT}${STREAM_DECK}`.matchAll(/\/api\/v1(\/[\w/]+)/g)].map((match) => match[1].replace(/\/$/, ""))
  assert.ok(paths.length > 6)
  for (const path of new Set(paths)) {
    const player = /^\/player(?:\/(pause|resume|skip|volume))?$/.exec(path)
    assert.ok(player || existsSync(`app/api/v1${path}/route.ts`), path)
  }
})
