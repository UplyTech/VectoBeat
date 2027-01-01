import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { RETENTION, purgeExpiredPersonalData, startRetentionScheduler } from "@/lib/retention"
import { NOW, daysAgo, ids } from "./support/retention-purge"

test("the scheduler runs once at start, then on its interval, and can be stopped", async () => {
  const runs: Date[] = []
  const timers: Array<{ fn: () => void; ms: number; unref: boolean }> = []
  const stop = startRetentionScheduler({
    run: async (now) => {
      runs.push(now)
      return {} as never
    },
    now: () => NOW,
    setInterval: (fn, ms) => {
      const timer = { fn, ms, unref: false }
      timers.push(timer)
      return { unref: () => { timer.unref = true } } as unknown as ReturnType<typeof setInterval>
    },
    clearInterval: () => {
      timers.length = 0
    },
  })
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(runs.length, 1)
  assert.equal(timers.length, 1)
  assert.equal(timers[0].ms, 6 * 60 * 60 * 1000)
  assert.equal(timers[0].unref, true)
  timers[0].fn()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(runs.length, 2)
  stop()
  assert.equal(timers.length, 0)
})

test("staff audit entries on accounts are deleted after 90 days; guild automation entries stay", async () => {
  assert.equal(RETENTION.staffAuditDays, 90)
  const tables: Record<string, Row[]> = {
    automationAction: [
      { id: "staff-old", guildId: "account:121212", action: "login_events_view", createdAt: daysAgo(91) },
      { id: "staff-new", guildId: "account:121212", action: "two_factor_unlock", createdAt: daysAgo(30) },
      { id: "guild-old", guildId: "343434", action: "queue_clear", createdAt: daysAgo(400) },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.automationAction), ["guild-old", "staff-new"])
  assert.equal(result.staffAuditEntries, 1)
})

test("translators: declined and removed ones go 90 days after the decision, all others stay", async () => {
  const tables: Record<string, Row[]> = {
    translator: [
      { id: "declined-old", state: "out", decidedAt: daysAgo(91) },
      { id: "declined-new", state: "out", decidedAt: daysAgo(89) },
      { id: "waiting", state: "waiting", decidedAt: null },
      { id: "in", state: "in", decidedAt: daysAgo(400) },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.translator), ["declined-new", "in", "waiting"])
  assert.equal(result.translators, 1)
})
