/** The log of team actions: written first, nothing happens without it, and it says whether it worked. */
import test from "node:test"
import assert from "node:assert/strict"
import { audited, auditTeam } from "@/lib/team/audit"
import { TeamError, teamAnswer } from "@/lib/team/errors"
import { createFakePrisma, type Row } from "./fake-prisma"

const ACTOR = { discordId: "111111111111111111", name: "Kim" }
const entry = { actor: ACTOR, area: "tickets" as const, action: "assign", target: "t1" }

test("the entry stands before the change and is completed afterwards", async () => {
  const tables: Record<string, Row[]> = { teamAudit: [] }
  const db = createFakePrisma(tables) as never
  const result = await audited(entry, async () => {
    assert.equal(tables.teamAudit.length, 1)
    assert.equal(tables.teamAudit[0].ok, undefined)
    return "done"
  }, db)
  assert.equal(result, "done")
  assert.equal(tables.teamAudit[0].ok, true)
  assert.equal(tables.teamAudit[0].actorId, ACTOR.discordId)
  await assert.rejects(audited(entry, async () => Promise.reject(new Error("down")), db), /down/)
  assert.equal(tables.teamAudit[1].ok, false)
})

test("without the log nothing is changed", async () => {
  let ran = false
  await assert.rejects(
    audited(entry, async () => {
      ran = true
    }, null),
    (error: TeamError) => error.status === 503 && error.code === "log_unavailable",
  )
  assert.equal(ran, false)
  await assert.rejects(auditTeam(ACTOR, "keys", "change_env", "X", undefined, null), TeamError)
})

test("answers name the problem, not the internals", async () => {
  const known = await teamAnswer(async () => {
    throw new TeamError(409, "not_set_up", { missing: ["GITHUB_TEAM_TOKEN"] })
  })
  assert.equal(known.status, 409)
  assert.deepEqual(await known.json(), { error: "not_set_up", missing: ["GITHUB_TEAM_TOKEN"] })
  const unknown = await teamAnswer(async () => {
    throw new Error("mysql://user:secret@host")
  })
  assert.equal(unknown.status, 500)
  assert.deepEqual(await unknown.json(), { error: "failed" })
})
