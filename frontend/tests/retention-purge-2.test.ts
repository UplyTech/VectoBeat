import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { purgeExpiredPersonalData } from "@/lib/retention"
import { daysAgo, monthsAgo, NOW, ids } from "./support/retention-purge"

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
