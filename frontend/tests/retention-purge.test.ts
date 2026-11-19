/**
 * Issue #55 (Folgeauftrag): the deletion periods in the privacy policy are
 * enforced by a job. The database is an in-memory stand-in; the network is
 * blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import {
  RETENTION,
  isContractRelatedTicket,
  purgeExpiredPersonalData,
  startRetentionScheduler,
} from "@/lib/retention"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

const NOW = new Date("2026-11-19T12:00:00Z")
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000)
const monthsAgo = (months: number, extraDays = 0) => {
  const date = new Date(NOW)
  date.setUTCMonth(date.getUTCMonth() - months)
  return new Date(date.getTime() - extraDays * 86_400_000)
}
const ids = (rows: Row[] | undefined) => (rows ?? []).map((row) => row.id).sort()

test("the policy matches the periods in the privacy policy", () => {
  assert.equal(RETENTION.pageViewMonths, 14)
  assert.equal(RETENTION.sessionDays, 90)
  assert.equal(RETENTION.loginEventDays, 90)
  assert.equal(RETENTION.supportMonths, 12)
  assert.equal(RETENTION.supportContractYears, 3)
  assert.equal(RETENTION.moderationMonths, 12)
  assert.equal(RETENTION.musicLearningDays, 90)
  assert.equal(RETENTION.unconfirmedNewsletterDays, 30)
})

test("page views older than 14 months are deleted, younger ones stay", async () => {
  const tables: Record<string, Row[]> = {
    sitePageView: [
      { id: "old", createdAt: monthsAgo(14, 1) },
      { id: "young", createdAt: monthsAgo(13, 20) },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.sitePageView), ["young"])
  assert.equal(result.sitePageViews, 1)
})

test("sessions are deleted 90 days after they ended; active ones stay", async () => {
  const tables: Record<string, Row[]> = {
    userSession: [
      // Revoked 91 days ago: gone.
      { id: "revoked-old", revokedAt: daysAgo(91), lastActive: daysAgo(95) },
      // Revoked 10 days ago: stays.
      { id: "revoked-new", revokedAt: daysAgo(10), lastActive: daysAgo(12) },
      // Not revoked, but the 7-day cookie ran out more than 90 days ago.
      { id: "expired", revokedAt: null, lastActive: daysAgo(98) },
      // Cookie ran out 89 days ago: stays.
      { id: "expired-recent", revokedAt: null, lastActive: daysAgo(96) },
      { id: "active", revokedAt: null, lastActive: daysAgo(1) },
    ],
    userLoginEvent: [
      { id: "login-old", createdAt: daysAgo(91) },
      { id: "login-new", createdAt: daysAgo(89) },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.userSession), ["active", "expired-recent", "revoked-new"])
  assert.deepEqual(ids(tables.userLoginEvent), ["login-new"])
  assert.equal(result.userSessions, 2)
  assert.equal(result.userLoginEvents, 1)
})

test("contract-related tickets are recognised by topic or subject", () => {
  assert.equal(isContractRelatedTicket({ topic: "Billing", subject: null }), true)
  assert.equal(isContractRelatedTicket({ topic: "General", subject: "Rechnung März fehlt" }), true)
  assert.equal(isContractRelatedTicket({ topic: "General", subject: "Refund for Pro plan" }), true)
  assert.equal(isContractRelatedTicket({ topic: "Widerruf", subject: null }), true)
  assert.equal(isContractRelatedTicket({ topic: "Incident", subject: "Bot is silent" }), false)
  assert.equal(isContractRelatedTicket({ topic: null, subject: null }), false)
  assert.equal(isContractRelatedTicket({ topic: "General", subject: "Question about the bot" }), false)
})

test("tickets: 12 months after the last activity, 3 years for contract-related ones", async () => {
  const tables: Record<string, Row[]> = {
    contactMessage: [
      { id: "general-old", topic: "General", subject: "Hello", updatedAt: monthsAgo(12, 1) },
      { id: "general-new", topic: "General", subject: "Hello", updatedAt: monthsAgo(11) },
      { id: "billing-2y", topic: "Billing", subject: "Invoice", updatedAt: monthsAgo(24) },
      { id: "billing-3y", topic: "Billing", subject: "Invoice", updatedAt: monthsAgo(36, 1) },
    ],
    contactMessageThread: [
      { id: "t1", ticketId: "general-old", createdAt: monthsAgo(13) },
      { id: "t2", ticketId: "billing-2y", createdAt: monthsAgo(24) },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.contactMessage), ["billing-2y", "general-new"])
  // The fake has no cascade; the job deletes the replies itself.
  assert.deepEqual(ids(tables.contactMessageThread), ["t2"])
  assert.equal(result.contactMessages, 2)
})

test("moderation data and the music learning log follow their periods", async () => {
  const tables: Record<string, Row[]> = {
    userInfraction: [
      { id: "inf-old", createdAt: monthsAgo(12, 1) },
      { id: "inf-new", createdAt: monthsAgo(6) },
    ],
    banAppeal: [
      { id: "app-old", infractionId: "inf-new", createdAt: monthsAgo(12, 1) },
      { id: "app-of-old", infractionId: "inf-old", createdAt: monthsAgo(2) },
      { id: "app-new", infractionId: "inf-new", createdAt: monthsAgo(1) },
    ],
    musicLearningLog: [
      { id: "log-old", createdAt: daysAgo(91) },
      { id: "log-new", createdAt: daysAgo(30) },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.userInfraction), ["inf-new"])
  assert.deepEqual(ids(tables.banAppeal), ["app-new"])
  assert.deepEqual(ids(tables.musicLearningLog), ["log-new"])
  assert.equal(result.userInfractions, 1)
  assert.equal(result.musicLearningLogs, 1)
})

test("unconfirmed newsletter sign-ups go after 30 days; confirmed and legacy rows stay", async () => {
  const tables: Record<string, Row[]> = {
    newsletterSubscriber: [
      { id: "pending-old", confirmedAt: null, confirmationSentAt: daysAgo(31) },
      { id: "pending-new", confirmedAt: null, confirmationSentAt: daysAgo(5) },
      { id: "confirmed", confirmedAt: daysAgo(40), confirmationSentAt: daysAgo(41) },
      // Signed up before double opt-in existed: no confirmation mail sent.
      { id: "legacy", confirmedAt: null, confirmationSentAt: null },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.newsletterSubscriber), ["confirmed", "legacy", "pending-new"])
  assert.equal(result.newsletterUnconfirmed, 1)
})

test("one failing table does not stop the others", async () => {
  const tables: Record<string, Row[]> = {
    musicLearningLog: [{ id: "log-old", createdAt: daysAgo(91) }],
  }
  const fake = createFakePrisma(tables)
  const broken = new Proxy(fake, {
    get: (target, prop: string) => {
      if (prop === "sitePageView") {
        return { deleteMany: async () => { throw new Error("table missing") } }
      }
      return target[prop]
    },
  })
  const result = await purgeExpiredPersonalData(NOW, broken)
  assert.equal(result.sitePageViews, 0)
  assert.deepEqual(ids(tables.musicLearningLog), [])
  assert.ok(result.errors.includes("sitePageViews"))
})

test("without a database the job does nothing", async () => {
  const result = await purgeExpiredPersonalData(NOW, null)
  assert.equal(result.sitePageViews, 0)
  assert.deepEqual(result.errors, [])
})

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
