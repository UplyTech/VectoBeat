import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { MATCHES, RULE_LIMIT, complete, isComplete, type Rule } from "../components/panel/rules"

test("bot and panel know the same combinations", () => {
  const python = readFileSync("../bot/src/services/rules_service.py", "utf8")
  const table = python.slice(python.indexOf("MATCHES:"), python.indexOf("}", python.indexOf("MATCHES:")))
  const known = Object.fromEntries([...table.matchAll(/"(\w+)": \(([^)]*)\)/g)].map(([, when, then]) => [when, [...then.matchAll(/"(\w+)"/g)].map((match) => match[1])]))
  assert.deepEqual(known, MATCHES)
  assert.equal(Number(/RULE_LIMIT = (\d+)/.exec(python)?.[1]), RULE_LIMIT)
})

test("a rule takes only what belongs to it", () => {
  const night: Rule = { id: "a", when: "time", then: "quieter", enabled: true, at: "23:00", mood: "party", game: "x" }
  assert.deepEqual(complete(night, []), { id: "a", when: "time", then: "quieter", enabled: true, at: "23:00", until: "07:00", volume: 40 })
})

test("another beginning keeps the end if both fit", () => {
  assert.equal(complete({ when: "empty", then: "mood", mood: "party", enabled: true }, []).mood, "party")
  assert.equal(complete({ when: "empty", then: "greeting", enabled: true }, []).then, "mood")
  assert.equal(complete({ when: "empty", then: "greeting", enabled: true }, ["friday"]).playlist, "friday")
})

test("a rule without a playlist or with one single moment is not ready", () => {
  assert.equal(isComplete({ when: "empty", then: "playlist", enabled: true }), false)
  assert.equal(isComplete({ when: "time", then: "quieter", enabled: true, at: "22:00", until: "22:00" }), false)
  assert.equal(isComplete({ when: "join", then: "greeting", enabled: true }), true)
})
