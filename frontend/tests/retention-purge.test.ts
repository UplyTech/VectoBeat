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
  yearEndCutoff,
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
      // Last message in 2023: the 3 years run from 31.12.2023, so it stays until 1.1.2027 (§ 199 BGB).
      { id: "billing-3y", topic: "Billing", subject: "Invoice", updatedAt: monthsAgo(36, 1) },
      { id: "billing-2022", topic: "Billing", subject: "Invoice", updatedAt: new Date("2022-12-31T23:00:00Z") },
    ],
    contactMessageThread: [
      { id: "t1", ticketId: "general-old", createdAt: monthsAgo(13) },
      { id: "t2", ticketId: "billing-2y", createdAt: monthsAgo(24) },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.contactMessage), ["billing-2y", "billing-3y", "general-new"])
  // The fake has no cascade; the job deletes the replies itself.
  assert.deepEqual(ids(tables.contactMessageThread), ["t2"])
  assert.equal(result.contactMessages, 2)
})

test("review L3: year-end cutoff starts the 3 years at the end of the year", () => {
  assert.equal(yearEndCutoff(NOW, 3).toISOString(), "2023-01-01T00:00:00.000Z")
  assert.equal(yearEndCutoff(new Date("2027-01-01T00:00:00Z"), 3).toISOString(), "2024-01-01T00:00:00.000Z")
})

test("review M1: contract data goes 3 years after the end of the year the contract ended; live plans stay", async () => {
  const tables: Record<string, Row[]> = {
    subscription: [
      { id: "ended-2022", guildId: "g1", status: "canceled", currentPeriodEnd: new Date("2022-06-30T00:00:00Z") },
      { id: "ended-2023", guildId: "g2", status: "canceled", currentPeriodEnd: new Date("2023-02-01T00:00:00Z") },
      { id: "live-old-period", guildId: "g3", status: "active", currentPeriodEnd: new Date("2021-01-01T00:00:00Z") },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.subscription), ["ended-2023", "live-old-period"])
  assert.equal(result.subscriptions, 1)
})

test("review M1: concierge, success pod, scale contacts, API key and forum logs and export logs follow their periods", async () => {
  const tables: Record<string, Row[]> = {
    subscription: [{ id: "s-live", guildId: "g-live", status: "active", currentPeriodEnd: daysAgo(-10) }],
    scaleAccountContact: [
      { id: "c-live", guildId: "g-live", updatedAt: monthsAgo(24) },
      { id: "c-ended-old", guildId: "g-ended", updatedAt: monthsAgo(12, 1) },
      { id: "c-ended-new", guildId: "g-ended2", updatedAt: monthsAgo(11) },
    ],
    conciergeRequest: [
      { id: "cr-old", createdAt: monthsAgo(14), resolvedAt: monthsAgo(13) },
      { id: "cr-open-old", createdAt: monthsAgo(13), resolvedAt: null },
      { id: "cr-recently-resolved", createdAt: monthsAgo(14), resolvedAt: monthsAgo(2) },
      { id: "cr-new", createdAt: monthsAgo(1), resolvedAt: null },
    ],
    successPodRequest: [
      { id: "sp-old", updatedAt: monthsAgo(12, 1) },
      { id: "sp-new", updatedAt: monthsAgo(3) },
    ],
    successPodEvent: [
      { id: "e-old", requestId: "sp-old" },
      { id: "e-new", requestId: "sp-new" },
    ],
    apiTokenEvent: [
      { id: "a-old", createdAt: monthsAgo(12, 1) },
      { id: "a-new", createdAt: monthsAgo(11) },
    ],
    forumEvent: [
      { id: "f-old", createdAt: monthsAgo(12, 1) },
      { id: "f-new", createdAt: monthsAgo(11) },
    ],
    dataExportRequest: [
      { id: "d-old", createdAt: daysAgo(31) },
      { id: "d-new", createdAt: daysAgo(29) },
    ],
  }
  const result = await purgeExpiredPersonalData(NOW, createFakePrisma(tables))
  assert.deepEqual(ids(tables.scaleAccountContact), ["c-ended-new", "c-live"])
  assert.deepEqual(ids(tables.conciergeRequest), ["cr-new", "cr-recently-resolved"])
  assert.deepEqual(ids(tables.successPodRequest), ["sp-new"])
  assert.deepEqual(ids(tables.successPodEvent), ["e-new"])
  assert.deepEqual(ids(tables.apiTokenEvent), ["a-new"])
  assert.deepEqual(ids(tables.forumEvent), ["f-new"])
  assert.deepEqual(ids(tables.dataExportRequest), ["d-new"])
  assert.deepEqual(result.errors, [])
  assert.equal(result.scaleAccountContacts + result.conciergeRequests + result.successPodRequests, 4)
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
