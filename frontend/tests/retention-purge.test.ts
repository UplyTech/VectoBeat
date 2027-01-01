/**
 * Issue #55 (Folgeauftrag): the deletion periods in the privacy policy are
 * enforced by a job. The database is an in-memory stand-in; the network is
 * blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { RETENTION, isContractRelatedTicket, purgeExpiredPersonalData, yearEndCutoff } from "@/lib/retention"
import { monthsAgo, NOW, ids, daysAgo } from "./support/retention-purge"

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
