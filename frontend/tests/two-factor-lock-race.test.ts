/**
 * R7-1: the backoff lock is checked in the same atomic update that takes the
 * attempt slot. Parallel requests after a lock expires get one guess per
 * backoff period, not a burst up to the window limit. A confirmed session
 * of the owner lifts the hard lock even while a backoff lock runs. The
 * owner gets an email when the backoff starts and when the hard lock is
 * reached, if login alerts are on.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { authenticator } from "otplib"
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
const twoFactor = require("@/lib/two-factor-check") as typeof import("@/lib/two-factor-check")
const route = (path: string) => require(`@/app/api/${path}/route`) as Record<string, (req: NextRequest) => Promise<Response>>
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "171717171717171717"
const SECRET = authenticator.generateSecret()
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
  tables.userSecurity = [
    {
      discordId: OWNER,
      twoFactorEnabled: true,
      twoFactorSecret: SECRET,
      loginAlerts: true,
      twoFactorFailedAttempts: 0,
      twoFactorConsecutiveFailures: 0,
      twoFactorLockedUntil: null,
      twoFactorLastStep: null,
      twoFactorWindowStart: null,
    },
  ]
  tables.userSession = []
  tables.userBackupCode = []
  tables.userContact = [{ discordId: OWNER, email: "owner@example.test", phone: null, stripeCustomerId: null }]
  mails.length = 0
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "owner", guilds: [] }))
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

let counter = 0
const session = (pending: boolean) => {
  counter += 1
  const token = `race-token-${counter}`
  tables.userSession.push({ id: `s-${counter}`, discordId: OWNER, sessionHash: hashSessionToken(token), revokedAt: null, twoFactorPending: pending, twoFactorFailedAttempts: 0, lastActive: new Date() })
  return token
}
const req = (token: string, body: unknown) =>
  new NextRequest(
    new Request("https://vectobeat.example/api/account/security/challenge", {
      method: "POST",
      headers: { cookie: `discord_token=${token}; discord_user_id=${OWNER}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  )
const wrongCode = () => String((Number(authenticator.generate(SECRET)) + 1) % 1_000_000).padStart(6, "0")
const challenge = (token: string, code: string) => route("account/security/challenge").POST(req(token, { discordId: OWNER, token: code }))
const security = () => tables.userSecurity[0]

test("a parallel burst after an expired backoff lock gets one guess, not twenty", async () => {
  security().twoFactorConsecutiveFailures = 12
  security().twoFactorLockedUntil = new Date(Date.now() - 1000)
  const sessions = [session(true), session(true), session(true), session(true)]
  const results = await Promise.all(sessions.flatMap((token) => Array.from({ length: 5 }, () => challenge(token, wrongCode()))))
  assert.equal(security().twoFactorConsecutiveFailures, 13, "more than one code was checked in the backoff period")
  const statuses = results.map((res) => res.status)
  // One request checked its code (400, or 401 when its session had used up
  // its five slots in the burst); all others found the account locked.
  assert.equal(statuses.filter((status) => status === 429).length, 19, JSON.stringify(statuses))
  assert.ok(security().twoFactorLockedUntil.getTime() >= Date.now() + twoFactor.twoFactorBackoffMs(13) - 5000)
})

test("below the backoff threshold parallel requests stay within the window limit", async () => {
  const sessions = [session(true), session(true), session(true), session(true), session(true)]
  await Promise.all(sessions.flatMap((token) => Array.from({ length: 5 }, () => challenge(token, wrongCode()))))
  // Nine checks before the backoff, then the request that reaches ten locks.
  assert.ok(security().twoFactorConsecutiveFailures <= twoFactor.TWO_FACTOR_BACKOFF_FROM, String(security().twoFactorConsecutiveFailures))
})

test("a valid code during the provisional lock is accepted and lifts it", async () => {
  security().twoFactorConsecutiveFailures = 12
  const result = await twoFactor.checkTwoFactorCode(OWNER, authenticator.generate(SECRET), { requireEnabled: true, sessionHash: null, signIn: true })
  assert.equal(result.ok, true)
  assert.equal(security().twoFactorLockedUntil, null)
  assert.equal(security().twoFactorConsecutiveFailures, 0)
})

test("a confirmed session lifts the hard lock even while a backoff lock runs", async () => {
  security().twoFactorConsecutiveFailures = twoFactor.TWO_FACTOR_CONSECUTIVE_MAX
  security().twoFactorLockedUntil = new Date(Date.now() + 20 * 60 * 60 * 1000)
  const pending = session(true)
  assert.equal((await challenge(pending, authenticator.generate(SECRET))).status, 423)
  const confirmed = session(false)
  const result = await twoFactor.checkTwoFactorCode(OWNER, authenticator.generate(SECRET), {
    requireEnabled: true,
    sessionHash: hashSessionToken(confirmed),
    sessionConfirmed: true,
  })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(security().twoFactorConsecutiveFailures, 0)
  assert.equal(security().twoFactorLockedUntil, null)
})

test("the owner gets an email when the backoff starts and at the hard lock", async () => {
  security().twoFactorConsecutiveFailures = twoFactor.TWO_FACTOR_BACKOFF_FROM - 1
  assert.equal((await challenge(session(true), wrongCode())).status, 400)
  assert.equal(mails.length, 1, "no alert when the backoff started")
  assert.equal(mails[0].to, "owner@example.test")
  // Further failures in the backoff do not send one mail each.
  security().twoFactorLockedUntil = null
  assert.equal((await challenge(session(true), wrongCode())).status, 400)
  assert.equal(mails.length, 1)
  security().twoFactorLockedUntil = null
  security().twoFactorConsecutiveFailures = twoFactor.TWO_FACTOR_CONSECUTIVE_MAX - 1
  assert.equal((await challenge(session(true), wrongCode())).status, 400)
  assert.equal(mails.length, 2, "no alert at the hard lock")
})

test("no lock alert when the owner turned login alerts off", async () => {
  security().loginAlerts = false
  security().twoFactorConsecutiveFailures = twoFactor.TWO_FACTOR_BACKOFF_FROM - 1
  assert.equal((await challenge(session(true), wrongCode())).status, 400)
  assert.equal(mails.length, 0)
})

test("R7b-2: when the conditional slot update hits no row, no code is checked", async () => {
  // A concurrent request took the lock between the reads and the update.
  // The slot is taken with updateMany (affected rows are reliable on MySQL);
  // even an update that ignored the extra filters must not let a code through.
  const real = fake as Record<string, any>
  const raced = new Proxy(real, {
    get: (target, prop: string) => {
      if (prop !== "userSecurity") return target[prop]
      const model = target.userSecurity
      return {
        ...model,
        updateMany: async (args: Row) => (args.data?.twoFactorConsecutiveFailures ? { count: 0 } : model.updateMany(args)),
        update: async ({ where, data, select }: Row) => model.update({ where: { discordId: where.discordId }, data, select }),
      }
    },
  })
  patch(prismaModule, "getPrismaClient", () => raced)
  const result = await twoFactor.checkTwoFactorCode(OWNER, authenticator.generate(SECRET), { requireEnabled: true, sessionHash: null, signIn: true })
  assert.equal(result.ok, false, "a code was checked without a counted slot")
  assert.equal(security().twoFactorLastStep, null)
  assert.equal(security().twoFactorConsecutiveFailures, 0)
})
