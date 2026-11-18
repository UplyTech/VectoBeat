/**
 * The Support Desk shows members only the statuses the API accepts from them:
 * open, resolved, closed, or the current status unchanged.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import {
  MEMBER_TICKET_STATUSES,
  TICKET_STATUS_OPTIONS,
  memberMaySetTicketStatus,
  memberTicketStatusOptions,
  normalizeTicketStatus,
} from "@/lib/ticket-status"

const values = (current: string | null) => memberTicketStatusOptions(current).map((option) => option.value)

test("an open ticket offers exactly open, resolved and closed", () => {
  assert.deepEqual(values("open"), ["open", "resolved", "closed"])
})

test("a waiting partner ticket keeps waiting as the unchanged choice, never accepted or declined", () => {
  assert.deepEqual(values("waiting"), ["waiting", "open", "resolved", "closed"])
  for (const current of ["waiting", "open", "accepted", "declined", "archived", null]) {
    const offered = values(current)
    assert.ok(!offered.includes("accepted") || current === "accepted", `${current}: accepted offered`)
    assert.ok(!offered.includes("declined") || current === "declined", `${current}: declined offered`)
    assert.ok(!offered.includes("archived") || current === "archived", `${current}: archived offered`)
  }
})

test("every option the UI offers is accepted by the server rule", () => {
  for (const { value: current } of TICKET_STATUS_OPTIONS) {
    for (const next of values(current)) {
      assert.ok(memberMaySetTicketStatus(next, current), `${current} -> ${next} offered but refused`)
    }
  }
})

test("the server rule refuses staff-only changes", () => {
  assert.equal(memberMaySetTicketStatus("accepted", "waiting"), false)
  assert.equal(memberMaySetTicketStatus("declined", "waiting"), false)
  assert.equal(memberMaySetTicketStatus("archived", "open"), false)
  assert.equal(memberMaySetTicketStatus("waiting", "waiting"), true)
  assert.deepEqual([...MEMBER_TICKET_STATUSES], ["open", "resolved", "closed"])
})

test("unknown statuses are shown as open", () => {
  assert.equal(normalizeTicketStatus("weird"), "open")
  assert.equal(normalizeTicketStatus(undefined), "open")
  assert.equal(normalizeTicketStatus("waiting"), "waiting")
})

test("the Support Desk and the ticket API use these helpers", () => {
  const ui = fs.readFileSync("components/support-desk.tsx", "utf8")
  assert.match(ui, /memberTicketStatusOptions\(currentTicketStatus\)\.map/)
  assert.doesNotMatch(ui, /USER_STATUS_OPTIONS|STATUS_OPTIONS\.filter/)
  const api = fs.readFileSync("app/api/support-tickets/[id]/route.ts", "utf8")
  assert.match(api, /memberMaySetTicketStatus\(statusUpdate, ticket\.status\)/)
})
