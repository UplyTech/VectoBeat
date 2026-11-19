/**
 * R5-1: 2FA is enforced on the server.
 *
 * - After the Discord login a session of an account with 2FA is "pending".
 *   verifyRequestForUser, requireUser and every route on top of them refuse
 *   it; only the challenge (and logout, which needs no check) accept it.
 * - The challenge marks the session as confirmed only with a valid TOTP code.
 * - A code's time step is accepted once (no replay).
 * - Five failed codes end a pending login session (revoked); the owner can
 *   still sign in with a new session. Over all sessions an account gets at
 *   most 20 checks per 15 minutes, then its challenge locks. Parallel
 *   requests cannot get more guesses than the limits.
 * - Turning 2FA off needs a valid current code; the secret cannot be set from
 *   outside, is not returned by GET, and setup does not hand it out while 2FA
 *   is on.
 *
 * The database is an in-memory stand-in for the Prisma client; the network is
 * blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import https from "node:https"
import http from "node:http"
import { NextRequest } from "next/server"
import { authenticator } from "otplib"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;(https as unknown as Record<string, unknown>).request = blocked
;(http as unknown as Record<string, unknown>).request = blocked
// fetch (Discord guild list, bot status) does not go through http.request.
globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch
process.env.SKIP_BOT_STATUS = "1"

/* eslint-disable @typescript-eslint/no-require-imports */
const { openTwoFactorSecret } = require("@/lib/two-factor-secret") as typeof import("@/lib/two-factor-secret")
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const { verifyRequestForUser } = require("@/lib/auth") as typeof import("@/lib/auth")
const nextHeaders = require("next/headers") as Record<string, unknown>
const route = (path: string) => require(`@/app/api/${path}/route`) as Record<string, (req: NextRequest) => Promise<Response>>
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "111111111111111111"
const SECRET = authenticator.generateSecret()

// ---------------------------------------------------------------- fake Prisma
type Row = Record<string, any>
const tables: Record<string, Row[]> = { userSession: [], userSecurity: [], userBackupCode: [] }

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (key === "OR") return (condition as Row[]).some((entry) => matches(row, entry))
    if (key === "user_sessions_discord_id_session_hash_key") return matches(row, condition)
    if (condition !== null && typeof condition === "object" && !(condition instanceof Date)) {
      const value = row[key]
      if ("lt" in condition) return value !== null && value !== undefined && value < condition.lt
      if ("lte" in condition) return value !== null && value !== undefined && value <= condition.lte
      if ("gt" in condition) return value !== null && value !== undefined && value > condition.gt
      if ("not" in condition) return value !== condition.not
      return false
    }
    return (row[key] ?? null) === condition
  })

const applyData = (row: Row, data: Row) => {
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    if (value !== null && typeof value === "object" && "increment" in value) row[key] = (row[key] ?? 0) + value.increment
    else row[key] = value
  }
  return row
}

const model = (name: string, defaults: Row) => ({
  findUnique: async ({ where }: Row) => tables[name].find((row) => matches(row, where)) ?? null,
  findFirst: async ({ where }: Row) => tables[name].find((row) => matches(row, where)) ?? null,
  findMany: async ({ where }: Row = {}) => tables[name].filter((row) => matches(row, where)),
  count: async ({ where }: Row = {}) => tables[name].filter((row) => matches(row, where)).length,
  create: async ({ data }: Row) => {
    const row = applyData({ id: `${name}-${tables[name].length + 1}`, ...defaults }, data)
    tables[name].push(row)
    return row
  },
  update: async ({ where, data }: Row) => {
    const row = tables[name].find((entry) => matches(entry, where))
    if (!row) throw new Error(`${name}.update: no row`)
    return applyData(row, data)
  },
  updateMany: async ({ where, data }: Row) => {
    const rows = tables[name].filter((row) => matches(row, where))
    rows.forEach((row) => applyData(row, data))
    return { count: rows.length }
  },
  upsert: async ({ where, update, create }: Row) => {
    const row = tables[name].find((entry) => matches(entry, where))
    if (row) return applyData(row, update)
    const created = applyData({ ...defaults }, create)
    tables[name].push(created)
    return created
  },
})

const fakePrisma = {
  userSession: model("userSession", { revokedAt: null, twoFactorPending: false, twoFactorFailedAttempts: 0, lastActive: new Date() }),
  userSecurity: model("userSecurity", {
    twoFactorEnabled: false,
    twoFactorSecret: null,
    loginAlerts: true,
    twoFactorFailedAttempts: 0,
    twoFactorLockedUntil: null,
    twoFactorLastStep: null,
    lastPasswordChange: null,
  }),
  userBackupCode: model("userBackupCode", {}),
}

// ---------------------------------------------------------------- clock
const realNow = Date.now
let clock = Date.UTC(2026, 10, 18, 12, 0, 0)
const codeAt = (offsetSteps = 0) => authenticator.clone({ epoch: clock + offsetSteps * 30_000 }).generate(SECRET)
const wrongCode = () => {
  const right = codeAt()
  return String((Number(right) + 1) % 1_000_000).padStart(6, "0")
}

const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  tables.userSession = []
  tables.userSecurity = [
    {
      discordId: OWNER,
      twoFactorEnabled: true,
      twoFactorSecret: SECRET,
      loginAlerts: true,
      twoFactorFailedAttempts: 0,
      twoFactorLockedUntil: null,
      twoFactorLastStep: null,
      lastPasswordChange: null,
    },
  ]
  tables.userBackupCode = []
  clock = Date.UTC(2026, 10, 18, 12, 0, 0)
  Date.now = () => clock
  patch(prismaModule, "getPrismaClient", () => fakePrisma)
  // verify-session reads cookies() from next/headers; outside a Next request scope it gets the test cookie.
  patch(nextHeaders, "cookies", async () => ({ get: (name: string) => (name === "discord_user_id" ? { value: OWNER } : undefined) }))
  patch(db as Record<string, unknown>, "getStoredUserProfile", async (id: string) => ({ id, username: "owner", email: "owner@example.test", guilds: [] }))
})
test.afterEach(() => {
  Date.now = realNow
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

let tokenCounter = 0
const login = async (pending: boolean) => {
  tokenCounter += 1
  const token = `discord-access-token-${tokenCounter}`
  await db.recordLoginSession({ discordId: OWNER, sessionHash: hashSessionToken(token), userAgent: `ua-${tokenCounter}`, ipAddress: null, location: null, twoFactorPending: pending })
  return token
}

const req = (method: string, url: string, token: string, body?: unknown) =>
  new NextRequest(
    new Request(`https://vectobeat.example${url}`, {
      method,
      headers: {
        cookie: `discord_token=${token}; discord_user_id=${OWNER}`,
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  )

const challenge = (token: string, code: string) =>
  route("account/security/challenge").POST(req("POST", "/api/account/security/challenge", token, { discordId: OWNER, token: code }))

// ---------------------------------------------------------------- tests

test("a session recorded as pending is not a valid session until confirmed", async () => {
  const token = await login(true)
  const hash = hashSessionToken(token)
  assert.equal(await db.resolveSessionState(OWNER, hash), "pending")
  assert.equal(await db.validateSessionHash(OWNER, hash), false)
  assert.equal(await db.markSessionTwoFactorVerified(OWNER, hash), true)
  assert.equal(await db.resolveSessionState(OWNER, hash), "active")
  assert.equal(await db.validateSessionHash(OWNER, hash), true)
})

test("a new login on a known session hash makes it pending again", async () => {
  const token = await login(true)
  const hash = hashSessionToken(token)
  await db.markSessionTwoFactorVerified(OWNER, hash)
  await db.recordLoginSession({ discordId: OWNER, sessionHash: hash, userAgent: "ua", ipAddress: null, location: null, twoFactorPending: true })
  assert.equal(await db.resolveSessionState(OWNER, hash), "pending")
})

test("verifyRequestForUser refuses a pending session unless the caller allows it", async () => {
  const token = await login(true)
  const plain = await verifyRequestForUser(req("GET", "/api/x", token), OWNER)
  assert.equal(plain.valid, false)
  assert.equal(plain.twoFactorPending, true)
  const allowed = await verifyRequestForUser(req("GET", "/api/x", token), OWNER, {}, { allowTwoFactorPending: true })
  assert.equal(allowed.valid, true)
  assert.equal(allowed.twoFactorPending, true)
})

test("protected routes refuse a pending session; the session check reports the pending 2FA only", async () => {
  const token = await login(true)
  assert.equal((await route("account/security").GET(req("GET", `/api/account/security?discordId=${OWNER}`, token))).status, 401)
  assert.equal((await route("account/security/backup-codes").GET(req("GET", `/api/account/security/backup-codes?discordId=${OWNER}`, token))).status, 401)
  assert.equal((await route("preferences").GET(req("GET", `/api/preferences?discordId=${OWNER}`, token))).status, 401)
  assert.equal((await route("account/security/setup").GET(req("GET", `/api/account/security/setup?discordId=${OWNER}`, token))).status, 401)
  const session = await route("verify-session").GET(req("GET", "/api/verify-session", token))
  const body = (await session.json()) as Record<string, unknown>
  assert.equal(body.authenticated, false)
  assert.equal(body.requiresTwoFactor, true)
  assert.equal(body.email, undefined)
  assert.equal(body.guilds, undefined)
})

test("the challenge confirms the session only with a valid code", async () => {
  const token = await login(true)
  assert.equal((await challenge(token, wrongCode())).status, 400)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(token)), "pending")
  const ok = await challenge(token, codeAt())
  assert.equal(ok.status, 200)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(token)), "active")
  assert.equal((await route("account/security").GET(req("GET", `/api/account/security?discordId=${OWNER}`, token))).status, 200)
  const session = (await (await route("verify-session").GET(req("GET", "/api/verify-session", token))).json()) as Record<string, unknown>
  assert.equal(session.authenticated, true)
  assert.equal(session.requiresTwoFactor, false)
})

test("a code is accepted once; its time step cannot be replayed", async () => {
  const first = await login(true)
  const code = codeAt()
  assert.equal((await challenge(first, code)).status, 200)
  const second = await login(true)
  assert.equal((await challenge(second, code)).status, 400)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(second)), "pending")
  // An older step inside the window is refused too.
  assert.equal((await challenge(second, codeAt(-1))).status, 400)
  clock += 30_000
  assert.equal((await challenge(second, codeAt())).status, 200)
})

test("(a) an attacker's pending session is revoked after five wrong codes; the owner's new session still signs in", async () => {
  const attacker = await login(true)
  for (let i = 0; i < 4; i += 1) {
    assert.equal((await challenge(attacker, wrongCode())).status, 400, `attempt ${i + 1}`)
  }
  assert.equal((await challenge(attacker, wrongCode())).status, 401, "fifth failure ends the session")
  const revoked = tables.userSession.find((row) => row.sessionHash === hashSessionToken(attacker))
  assert.ok(revoked?.revokedAt, "attacker session not revoked")
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(attacker)), null)
  // Even the right code no longer helps the revoked session.
  assert.equal((await challenge(attacker, codeAt())).status, 401)

  const owner = await login(true)
  assert.equal((await challenge(owner, codeAt())).status, 200)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(owner)), "active")
})

test("(b) the account limit applies across sessions: 20 checks per 15 minutes, then a lock", async () => {
  for (let s = 0; s < 4; s += 1) {
    const session = await login(true)
    for (let i = 0; i < 5; i += 1) await challenge(session, wrongCode())
  }
  assert.equal(tables.userSecurity[0].twoFactorFailedAttempts, 20)
  const next = await login(true)
  const locked = await challenge(next, codeAt())
  assert.equal(locked.status, 429)
  assert.ok(Number(locked.headers.get("retry-after")) > 0)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(next)), "pending")
  clock += 15 * 60_000 + 1_000
  assert.equal((await challenge(next, codeAt())).status, 200)
})

test("the account window expires: failures older than 15 minutes do not count", async () => {
  for (let s = 0; s < 3; s += 1) {
    const session = await login(true)
    for (let i = 0; i < 5; i += 1) await challenge(session, wrongCode())
  }
  clock += 15 * 60_000 + 1_000
  for (let s = 0; s < 2; s += 1) {
    const session = await login(true)
    for (let i = 0; i < 5; i += 1) await challenge(session, wrongCode())
  }
  const owner = await login(true)
  assert.equal((await challenge(owner, codeAt())).status, 200)
})

test("parallel guesses on one session cannot exceed the session limit", async () => {
  const token = await login(true)
  const results = await Promise.all(Array.from({ length: 20 }, () => challenge(token, wrongCode())))
  const checked = results.filter((res) => res.status === 400).length
  assert.ok(checked <= 5, `${checked} codes were checked`)
  assert.ok(tables.userSecurity[0].twoFactorFailedAttempts <= 5, "more than five codes reached the account counter")
  assert.equal((await challenge(token, codeAt())).status, 401)
})

test("turning 2FA off needs a valid current code; the secret cannot be set or read", async () => {
  const token = await login(true)
  assert.equal((await challenge(token, codeAt())).status, 200)
  clock += 30_000
  const security = route("account/security")
  const put = (body: Record<string, unknown>) => security.PUT(req("PUT", "/api/account/security", token, { discordId: OWNER, ...body }))

  assert.equal((await put({ twoFactorEnabled: false })).status, 400)
  assert.equal((await put({ twoFactorEnabled: false, code: wrongCode() })).status, 400)
  assert.equal((await put({ twoFactorSecret: "ATTACKERSECRET" })).status, 400)
  // Already on: "on" changes nothing.
  assert.equal((await put({ twoFactorEnabled: true })).status, 200)
  assert.equal(tables.userSecurity[0].twoFactorEnabled, true)
  assert.equal(openTwoFactorSecret(String(tables.userSecurity[0].twoFactorSecret)).secret, SECRET)

  const read = (await (await security.GET(req("GET", `/api/account/security?discordId=${OWNER}`, token))).json()) as Record<string, unknown>
  assert.equal(read.twoFactorEnabled, true)
  assert.ok(!("twoFactorSecret" in read), "GET returned the TOTP secret")

  const setup = await route("account/security/setup").GET(req("GET", `/api/account/security/setup?discordId=${OWNER}`, token))
  assert.equal(setup.status, 409)
  assert.ok(!JSON.stringify(await setup.json()).includes(SECRET))

  const off = await put({ twoFactorEnabled: false, code: codeAt() })
  assert.equal(off.status, 200)
  assert.ok(!JSON.stringify(await off.json()).includes(SECRET))
  assert.equal(tables.userSecurity[0].twoFactorEnabled, false)
  assert.equal(tables.userSecurity[0].twoFactorSecret, null)

  // Other settings still change without a code.
  assert.equal((await put({ loginAlerts: false })).status, 200)
  assert.equal(tables.userSecurity[0].loginAlerts, false)
})

test("an active session that sends wrong codes to turn 2FA off is revoked after five", async () => {
  const token = await login(true)
  assert.equal((await challenge(token, codeAt())).status, 200)
  const put = (code: string) =>
    route("account/security").PUT(req("PUT", "/api/account/security", token, { discordId: OWNER, twoFactorEnabled: false, code }))
  for (let i = 0; i < 4; i += 1) {
    assert.equal((await put(wrongCode())).status, 400, `attempt ${i + 1}`)
  }
  assert.equal((await put(wrongCode())).status, 401, "fifth failure ends the session")
  clock += 30_000
  const sixth = await put(codeAt())
  assert.equal(sixth.status, 401, "sixth attempt, even with the right code")
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(token)), null)
  assert.equal(tables.userSecurity[0].twoFactorEnabled, true)
})

test("a valid code resets the session's failure count", async () => {
  const token = await login(true)
  for (let i = 0; i < 4; i += 1) await challenge(token, wrongCode())
  assert.equal((await challenge(token, codeAt())).status, 200)
  const row = tables.userSession.find((entry) => entry.sessionHash === hashSessionToken(token))
  assert.equal(row?.twoFactorFailedAttempts, 0)
})

test("the login callback records the session as pending when the account has 2FA", () => {
  const source = fs.readFileSync("app/api/auth/discord/callback/route.ts", "utf8")
  assert.match(source, /recordLoginSession\(\{[^}]*twoFactorPending:\s*security\.twoFactorEnabled/)
})

test("R6-2: setup hands out a new secret on every call while 2FA is off", async () => {
  const token = await login(false)
  tables.userSecurity[0].twoFactorEnabled = false
  const old = tables.userSecurity[0].twoFactorSecret
  const setup = async () => {
    const res = await route("account/security/setup").GET(req("GET", `/api/account/security/setup?discordId=${OWNER}`, token))
    assert.equal(res.status, 200)
    return ((await res.json()) as { secret: string; otpauth: string })
  }
  const first = await setup()
  const second = await setup()
  assert.notEqual(first.secret, old, "the stored secret was handed out again")
  assert.notEqual(second.secret, first.secret, "setup returned the same secret twice")
  assert.ok(second.otpauth.includes(`secret=${second.secret}`))
  // A code for the earlier secret does not turn 2FA on.
  const earlier = authenticator.clone({ epoch: clock }).generate(first.secret)
  const verify = (code: string) => route("account/security/verify").POST(req("POST", "/api/account/security/verify", token, { discordId: OWNER, token: code }))
  assert.equal((await verify(earlier)).status, 400)
  assert.equal(tables.userSecurity[0].twoFactorEnabled, false)
  assert.equal((await verify(authenticator.clone({ epoch: clock }).generate(second.secret))).status, 200)
  assert.equal(tables.userSecurity[0].twoFactorEnabled, true)
})

test("R6-4: turning 2FA on revokes every other session of the account", async () => {
  tables.userSecurity[0].twoFactorEnabled = false
  tables.userSecurity[0].twoFactorSecret = null
  const current = await login(false)
  const stolen = await login(false)
  const other = await login(false)
  const res = await route("account/security/setup").GET(req("GET", `/api/account/security/setup?discordId=${OWNER}`, current))
  const { secret } = (await res.json()) as { secret: string }
  const ok = await route("account/security/verify").POST(
    req("POST", "/api/account/security/verify", current, { discordId: OWNER, token: authenticator.clone({ epoch: clock }).generate(secret) }),
  )
  assert.equal(ok.status, 200)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(current)), "active")
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(stolen)), null)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(other)), null)
})
