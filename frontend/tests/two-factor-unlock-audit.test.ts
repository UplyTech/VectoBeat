/**
 * R7-4: a staff unlock of an account's 2FA locks leaves a lasting audit
 * entry (staff id, target, time) and emails the account owner. Without the
 * audit entry nothing is unlocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch
process.env.SKIP_BOT_STATUS = "1"

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const mailer = require("@/lib/mailer") as Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const unlockRoute = require("@/app/api/admin/users/two-factor-unlock/route") as { POST: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "191919191919191919"
const STAFF = "929292929292929292"
const STAFF_TOKEN = "staff-unlock-token"
const tables: Record<string, Row[]> = {}
const fake = createFakePrisma(tables)
const mails: Array<{ to: string; subject: string }> = []
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key]
  tables.userSecurity = [{ discordId: OWNER, twoFactorEnabled: true, twoFactorSecret: null, loginAlerts: false, twoFactorConsecutiveFailures: 100, twoFactorFailedAttempts: 3, twoFactorLockedUntil: new Date(Date.now() + 3_600_000), twoFactorWindowStart: new Date() }]
  tables.userSession = [{ id: "staff", discordId: STAFF, sessionHash: hashSessionToken(STAFF_TOKEN), revokedAt: null, twoFactorPending: false, twoFactorFailedAttempts: 0, lastActive: new Date() }]
  tables.userContact = [{ discordId: OWNER, email: "owner@example.test", phone: null, stripeCustomerId: null }]
  tables.automationAction = []
  mails.length = 0
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "staff", guilds: [] }))
  patch(db, "getUserRole", async (id: string) => (id === STAFF ? "admin" : "member"))
  patch(mailer, "sendNotificationEmail", async (payload: { to: string; subject: string }) => {
    mails.push({ to: payload.to, subject: payload.subject })
    return { delivered: true }
  })
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const unlock = () =>
  unlockRoute.POST(
    new NextRequest(
      new Request("https://vectobeat.example/api/admin/users/two-factor-unlock", {
        method: "POST",
        headers: { cookie: `discord_token=${STAFF_TOKEN}; discord_user_id=${STAFF}`, "content-type": "application/json" },
        body: JSON.stringify({ discordId: STAFF, targetId: OWNER }),
      }),
    ),
  )

test("a staff unlock is recorded and the owner is told", async () => {
  const res = await unlock()
  assert.equal(res.status, 200)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 0)
  assert.equal(tables.automationAction.length, 1, "no audit entry")
  const entry = tables.automationAction[0]
  assert.equal(entry.action, "two_factor_unlock")
  assert.equal(entry.metadata.actorId, STAFF)
  assert.equal(entry.metadata.targetId, OWNER)
  assert.ok(entry.createdAt instanceof Date)
  // Sent even with login alerts off: support acting on the account is always reported.
  assert.deepEqual(mails.map((mail) => mail.to), ["owner@example.test"])
})

test("without an audit entry nothing is unlocked", async () => {
  const realClient = fake
  patch(prismaModule, "getPrismaClient", () =>
    new Proxy(realClient, {
      get: (target, prop: string) =>
        prop === "automationAction"
          ? { create: async () => Promise.reject(new Error("audit table unavailable")) }
          : (target as Record<string, unknown>)[prop],
    }),
  )
  const res = await unlock()
  assert.equal(res.status, 500)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 100)
  assert.equal(mails.length, 0)
})
