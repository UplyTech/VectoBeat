/** The page "Today": only the areas of the role, in a fixed order, and no all-clear by guessing. */
import test from "node:test"
import assert from "node:assert/strict"
import { readToday, WAITING } from "@/lib/team/today"
import { TASKS, taskWords } from "@/components/team/today"
import { TeamError } from "@/lib/team/errors"

const count = (n: number) => async () => n
const sources = {
  tickets: { area: "tickets" as const, count: count(2) },
  mails: { area: "mail" as const, count: count(0) },
  errors: { area: "errors" as const, count: async () => Promise.reject(new Error("down")) },
  pulls: { area: "github" as const, count: async () => Promise.reject(new TeamError(409, "not_set_up")) },
  translations: { area: "translations" as const, count: count(1) },
}

test("everybody sees the work of their own areas", async () => {
  assert.deepEqual(await readToday("support", { db: {}, sources }), { waiting: [{ kind: "tickets", count: 2 }], unknown: [] })
  assert.deepEqual(await readToday("translator", { db: {}, sources }), { waiting: [{ kind: "translations", count: 1 }], unknown: [] })
  assert.deepEqual(await readToday("member", { db: {}, sources }), { waiting: [], unknown: [] })
})

test("what could not be counted is named, what is not set up is not", async () => {
  assert.deepEqual(await readToday("admin", { db: {}, sources }), { waiting: [{ kind: "tickets", count: 2 }, { kind: "translations", count: 1 }], unknown: ["errors"] })
})

test("every kind of work has words for one and for many", () => {
  for (const kind of WAITING) {
    assert.match(taskWords(kind, 1).de!, /^1 /, kind)
    assert.match(taskWords(kind, 3).de!, /^3 /, kind)
    assert.match(TASKS[kind].href, /^\/(control-panel\/admin|community)/)
  }
})
