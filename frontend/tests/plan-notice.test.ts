/** "Tell me when it starts": one mail once paid plans can be bought. Consent, unsubscribe and deletion. No network. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const mailer = require("@/lib/mailer") as Record<string, unknown>
const notice = require("@/lib/plan-notice") as typeof import("@/lib/plan-notice")
const route = require("@/app/api/plan-notice/route") as typeof import("@/app/api/plan-notice/route")
const unsubscribe = require("@/app/api/plan-notice/unsubscribe/route") as typeof import("@/app/api/plan-notice/unsubscribe/route")
const { purgeExpiredPersonalData } = require("@/lib/retention") as typeof import("@/lib/retention")
const { Plans } = require("@/components/plans") as typeof import("@/components/plans")
/* eslint-enable @typescript-eslint/no-require-imports */

const MIA = "123456789012345678"
type Sent = { to: string; subject: string; html: string; headers?: Record<string, string> }
let tables: Record<string, Row[]>
let sent: Sent[]
let delivered = true
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
const rows = () => tables.planNotice
const tokenIn = (html: string, action: string) => new RegExp(`/plan-notice\\?action=${action}&(?:amp;)?token=([A-Za-z0-9_-]+)`).exec(html)?.[1] ?? assert.fail(`no ${action} link`)
const on = { PAYMENTS_ENABLED: "true" }

test.beforeEach(() => {
  tables = { planNotice: [] }
  sent = []
  delivered = true
  patch(prismaModule, "getPrismaClient", () => createFakePrisma(tables))
  patch(mailer, "sendNotificationEmail", async (mail: Sent) => (sent.push(mail), { delivered }))
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

test("an email only counts after the link in the mail", async () => {
  await notice.askByEmail("mia@example.org", "de")
  assert.equal(rows()[0].confirmedAt ?? null, null)
  const token = tokenIn(sent[0].html, "confirm")
  assert.equal(JSON.stringify(rows()).includes(token), false, "only a hash is stored")
  assert.equal(await notice.sendPlanNotices(new Date(), on), 0)
  assert.equal(await notice.confirmPlanNotice("x".repeat(43)), false)
  assert.equal(await notice.confirmPlanNotice(token), true)
  assert.equal(await notice.confirmPlanNotice(token), false)
  assert.ok(rows()[0].confirmedAt)
})

test("the link in the mail runs out after 30 days, and asking twice sends one mail", async () => {
  const start = new Date("2026-12-01T00:00:00Z")
  await notice.askByEmail("mia@example.org", "en", start)
  await notice.askByEmail("mia@example.org", "en", new Date(start.getTime() + 60_000))
  assert.equal(sent.length, 1)
  assert.equal(await notice.confirmPlanNotice(tokenIn(sent[0].html, "confirm"), new Date("2027-01-02T00:00:00Z")), false)
})

test("signed-in people are entered with the address of their account and can leave again", async () => {
  assert.equal(await notice.askByAccount({ id: MIA, email: null }, "de"), "email_needed")
  assert.equal(await notice.askByAccount({ id: MIA, email: "Mia@Example.org" }, "de"), "on")
  assert.deepEqual([rows()[0].email, rows()[0].discordId, sent.length], ["mia@example.org", MIA, 0])
  assert.equal(await notice.askByAccount({ id: MIA, email: "mia@example.org" }, "de"), "on")
  assert.equal(rows().length, 1)
  assert.equal(await notice.hasPlanNotice(MIA), true)
  await notice.leaveByAccount(MIA)
  assert.deepEqual([rows().length, await notice.hasPlanNotice(MIA)], [0, false])
})

test("when sales start, everybody gets one mail and is deleted", async () => {
  await notice.askByAccount({ id: MIA, email: "mia@example.org" }, "de")
  assert.equal(await notice.sendPlanNotices(new Date(), {}), 0)
  assert.equal(sent.length, 0, "nothing goes out while sales are off")
  delivered = false
  assert.equal(await notice.sendPlanNotices(new Date(), on), 0)
  assert.equal(rows().length, 1, "a failed mail is tried again")
  delivered = true
  assert.equal(await notice.sendPlanNotices(new Date(), on), 1)
  const mail = sent.at(-1)!
  assert.match(mail.html, /\/pricing/)
  tokenIn(mail.html, "unsubscribe")
  assert.equal(mail.headers?.["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click")
  assert.equal(rows().length, 0)
  assert.equal(await notice.sendPlanNotices(new Date(), on), 0)
})

test("two servers at once do not send the mail twice", async () => {
  await notice.askByAccount({ id: MIA, email: "mia@example.org" }, "en")
  await Promise.all([notice.sendPlanNotices(new Date(), on), notice.sendPlanNotices(new Date(), on)])
  assert.equal(sent.length, 1)
})

test("the unsubscribe link deletes the address, also with one click in the mail program", async () => {
  await notice.askByAccount({ id: MIA, email: "mia@example.org" }, "en")
  const token = rows()[0].unsubscribeToken
  const answer = await unsubscribe.POST(new NextRequest(`https://vectobeat.example/api/plan-notice/unsubscribe?token=${token}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "List-Unsubscribe=One-Click" }))
  assert.equal(answer.status, 200)
  assert.equal(rows().length, 0)
})

test("the route refuses strangers and gives the same answer for every address", async () => {
  const post = (body: object) => route.POST(new NextRequest("https://vectobeat.example/api/plan-notice", { method: "POST", body: JSON.stringify(body) }))
  assert.equal((await post({ discordId: MIA })).status, 401)
  assert.equal((await post({ email: "nope" })).status, 400)
  const first = await post({ email: "mia@example.org" })
  await notice.confirmPlanNotice(tokenIn(sent[0].html, "confirm"))
  const second = await post({ email: "mia@example.org" })
  assert.deepEqual([first.status, await first.json()], [second.status, await second.json()])
  assert.equal(sent.length, 1)
})

test("unconfirmed entries go after 30 days, confirmed ones after 12 months", async () => {
  const now = new Date("2028-01-10T00:00:00Z")
  tables.planNotice = [
    { id: "old", confirmedAt: null, confirmationSentAt: new Date("2027-12-01T00:00:00Z"), createdAt: new Date("2027-12-01T00:00:00Z") },
    { id: "new", confirmedAt: null, confirmationSentAt: new Date("2028-01-09T00:00:00Z"), createdAt: new Date("2028-01-09T00:00:00Z") },
    { id: "year", confirmedAt: new Date("2027-01-01T00:00:00Z"), createdAt: new Date("2027-01-01T00:00:00Z") },
    { id: "fresh", confirmedAt: new Date("2027-12-01T00:00:00Z"), createdAt: new Date("2027-12-01T00:00:00Z") },
  ]
  await purgeExpiredPersonalData(now)
  assert.deepEqual(rows().map((row) => row.id), ["new", "fresh"])
})

test("the plan cards offer it only while sales are off, and the privacy policy names it", () => {
  assert.match(renderToStaticMarkup(createElement(Plans, { paymentsEnabled: false })), /Sag mir Bescheid, wenn es losgeht|Tell me when it starts/)
  assert.doesNotMatch(renderToStaticMarkup(createElement(Plans, { paymentsEnabled: true })), /Sag mir Bescheid|Tell me when/)
  const policy = fs.readFileSync("lib/legal/privacy.ts", "utf8")
  assert.match(policy, /Sag mir Bescheid, wenn es losgeht/)
  assert.match(policy, /Tell me when it starts/)
})
