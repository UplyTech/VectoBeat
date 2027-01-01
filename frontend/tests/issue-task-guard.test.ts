import assert from "node:assert/strict"
import test from "node:test"

const guard = require("../../.github/scripts/issue-task-guard.cjs") as {
  decide: (given: { issue: object; comments?: object[]; subIssues?: object[] }) => { action: string; openTasks: Array<{ reason: string }>; openSubIssues: object[]; missingJustification: boolean }
  buildComment: (decision: object) => string
}
const closed = (body: string, state_reason = "completed") => ({ body, state_reason, closed_at: "2027-01-01T12:00:00Z" })

test("an issue stays closed only with every task ticked and backed up", () => {
  assert.equal(guard.decide({ issue: closed("- [x] Done in #12\n- [x] Seen on https://example.org/run/1\n- [x] `1a2b3c4` does it") }).action, "allow")
  const open = guard.decide({ issue: closed("- [ ] Not yet\n- [x] Done, trust me") })
  assert.equal(open.action, "reopen")
  assert.deepEqual(open.openTasks.map((task) => task.reason), ["unchecked", "no-evidence"])
})

test("boxes in a block of code are examples and do not count", () => {
  assert.equal(guard.decide({ issue: closed("```\n- [ ] an example\n```") }).action, "allow")
})

test("an open sub-issue opens the issue again and is named", () => {
  const decision = guard.decide({ issue: closed(""), subIssues: [{ state: "open", number: 7, title: "Rest" }, { state: "closed", number: 8 }] })
  assert.equal(decision.action, "reopen")
  assert.match(guard.buildComment(decision), /#7 Rest/)
})

test("not planned needs a reason written by a person", () => {
  const issue = closed("- [ ] never", "not_planned")
  assert.equal(guard.decide({ issue }).action, "reopen")
  const by = (type: string) => [{ user: { type }, body: "The page does not exist any more.", created_at: "2027-01-01T11:00:00Z" }]
  assert.equal(guard.decide({ issue, comments: by("User") }).action, "allow")
  assert.equal(guard.decide({ issue, comments: by("Bot") }).action, "reopen")
})
