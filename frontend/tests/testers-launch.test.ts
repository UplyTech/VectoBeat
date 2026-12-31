/** Testers with Pro for as long as the test runs, and the month for the first hundred servers. */
import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { CommunityError } from "../lib/community/core"
import { LAUNCH_SERVERS, launchedAt, takeLaunchMonth } from "../lib/community/launch"
import { proDaysUntil } from "../lib/community/pro-days"
import { decideTester, leaveTest, signUpToTest, testerOf, testOpen } from "../lib/community/testers"

const A = "1000000001"
const guild = { id: "2000000001", name: "Nachteulen" }
const other = { id: "2000000002", name: "Lobby" }
const now = new Date("2027-01-10T12:00:00Z")
const env = { TEST_PHASE_ENDS: "2027-02-01T00:00:00Z", LAUNCH_AT: "2027-01-01T00:00:00Z" }
const code = (wanted: string) => (error: unknown) => error instanceof CommunityError && error.code === wanted
const world = () => {
  const all: Record<string, Row[]> = {}
  return { all, db: createFakePrisma(all, { tester: { createdAt: now, decidedAt: null } }) }
}

test("a tester has Pro until the test ends, and it goes when they stop", async () => {
  const { all, db } = world()
  await signUpToTest({ id: A, name: "Mila" }, guild, { wish: "Karaoke", showName: true }, db, env, now)
  assert.equal(await proDaysUntil(guild.id, db, now), null, "signing up alone brings nothing")
  await decideTester(A, "in", db, env, now)
  assert.equal((await proDaysUntil(guild.id, db, now))?.toISOString(), "2027-02-01T00:00:00.000Z")
  assert.deepEqual(all.achievementUnlock.map((row) => row.achievement), ["tester"])
  await decideTester(A, "in", db, env, now)
  assert.equal(all.proDay.length, 1, "a second click brings nothing more")
  await assert.rejects(signUpToTest({ id: A, name: "Mila" }, other, {}, db, env, now), code("test_server_fixed"))
  await leaveTest(A, db, now)
  assert.equal(await testerOf(A, db), null)
  assert.equal(await proDaysUntil(guild.id, db, new Date(now.getTime() + 1)), null)
  assert.deepEqual(all.communityOutbox.filter((row) => row.payload.role === "tester").at(-1)?.payload, { userId: A, role: "tester", on: false })
})

test("after the end nobody can sign up or be taken in", async () => {
  const { db } = world()
  const late = new Date("2027-02-02T00:00:00Z")
  assert.equal(testOpen({}, late), true)
  assert.equal(testOpen(env, late), false)
  await signUpToTest({ id: A, name: "Mila" }, guild, {}, db, env, now)
  await assert.rejects(decideTester(A, "in", db, env, late), code("test_over"))
  await assert.rejects(signUpToTest({ id: A, name: "Mila" }, guild, {}, db, env, late), code("test_over"))
})

test("a hundred servers get one month each, after days they already have", async () => {
  const { all, db } = world()
  await assert.rejects(takeLaunchMonth(A, guild, db, {}, now), code("not_yet"))
  assert.equal(launchedAt({ LAUNCH_AT: "2027-03-01" }, now), null)
  all.proDay = [{ id: "x", guildId: guild.id, source: "points", startsAt: now, endsAt: new Date("2027-01-12T12:00:00Z") }]
  assert.equal((await takeLaunchMonth(A, guild, db, env, now)).until, "2027-02-11T12:00:00.000Z")
  assert.deepEqual(all.achievementUnlock.map((row) => [row.subject, row.achievement]), [["server", "launch"]])
  await assert.rejects(takeLaunchMonth(A, guild, db, env, now), code("launch_taken"))
  for (let place = 1; place < LAUNCH_SERVERS; place += 1) all.proDay.push({ id: String(place), guildId: `3${place}`, source: "launch", startsAt: now, endsAt: now })
  await assert.rejects(takeLaunchMonth(A, other, db, env, now), code("launch_full"))
})
