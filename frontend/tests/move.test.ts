import assert from "node:assert/strict"
import test from "node:test"
import { suggest } from "../components/panel/move"
import { defaultServerFeatureSettings } from "../lib/server-settings"

const now = { ...defaultServerFeatureSettings }

test("habits become settings, and what is already right is left out", () => {
  const { changes, needsPlan } = suggest({ sign: "?", messages: "one", skip: "vote", stays: true }, now, "starter")
  assert.deepEqual(changes, { customPrefix: "?", skipMode: "vote", stayConnected: true })
  assert.deepEqual(needsPlan, [])
})

test("without a plan it says what is missing instead of failing", () => {
  const { changes, needsPlan } = suggest({ sign: "?", messages: "per_song", stays: true }, now, "free")
  assert.deepEqual(changes, { playerMessage: "per_song" })
  assert.deepEqual(needsPlan, ["customPrefix", "stayConnected"])
})

test("no answers and strange signs change nothing", () => {
  assert.deepEqual(suggest({}, now, "pro").changes, {})
  assert.deepEqual(suggest({ sign: "a b" }, now, "pro").changes, {})
  assert.deepEqual(suggest({ sign: "/" }, now, "pro").changes, { prefixEnabled: false })
})
