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
 *   most 20 checks per 15 minutes; failures in a row lock it with backoff
 *   from ten on and stop new sign-ins at 100 (R6-1). Parallel requests
 *   cannot get more guesses than the limits.
 * - Turning 2FA off needs a valid current code; the secret cannot be set from
 *   outside, is not returned by GET, and setup does not hand it out while 2FA
 *   is on.
 *
 * The database is an in-memory stand-in for the Prisma client; the network is
 * blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { login, hashSessionToken, db, OWNER, verifyRequestForUser, req, route, challenge, wrongCode, codeAt, state, tables } from "./support/two-factor-enforcement"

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
  state.clock += 30_000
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

test("(b) the account limit applies across sessions: from ten failures in a row the challenge locks (R6-1 backoff)", async () => {
  for (let s = 0; s < 2; s += 1) {
    const session = await login(true)
    for (let i = 0; i < 5; i += 1) await challenge(session, wrongCode())
  }
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 10)
  const next = await login(true)
  const locked = await challenge(next, codeAt())
  assert.equal(locked.status, 429)
  assert.ok(Number(locked.headers.get("retry-after")) > 0)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(next)), "pending")
  state.clock += 15 * 60_000 + 1_000
  assert.equal((await challenge(next, codeAt())).status, 200)
})
