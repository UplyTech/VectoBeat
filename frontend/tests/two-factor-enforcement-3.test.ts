import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { state, failUntilRefused, tables, login, challenge, codeAt, db, OWNER, hashSessionToken, route, req, wrongCode, SECRET, patch } from "./support/two-factor-enforcement"

test("R6-1: consecutive failures survive window expiry, back off exponentially and stop at 100", async () => {
  const started = state.clock
  let maxSeen = 0
  let last: Response | null = null
  for (let round = 0; round < 3000; round += 1) {
    last = await failUntilRefused()
    maxSeen = Math.max(maxSeen, tables.userSecurity[0].twoFactorConsecutiveFailures ?? 0)
    if (last?.status === 423) break
    const wait = Number(last?.headers.get("retry-after") || 0)
    state.clock += (wait > 0 ? wait : 1) * 1000 + 1000
  }
  assert.equal(last?.status, 423, "the account challenge never locked hard")
  assert.ok(maxSeen <= 100, `${maxSeen} consecutive codes were checked`)
  assert.ok(state.clock - started > 60 * 24 * 3600_000, "100 guesses were reachable in under 60 days")
  // The hard lock does not expire by itself.
  state.clock += 365 * 24 * 3600_000
  const later = await login(true)
  assert.equal((await challenge(later, codeAt())).status, 423)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(later)), "pending")
})

test("R6-1: the owner lifts the hard lock from a signed-in session with a valid code", async () => {
  const owner = await login(true)
  assert.equal((await challenge(owner, codeAt())).status, 200)
  tables.userSecurity[0].twoFactorConsecutiveFailures = 100
  state.clock += 30_000
  const attacker = await login(true)
  assert.equal((await challenge(attacker, codeAt())).status, 423)
  // A confirmed session may still check a code: it proves possession and lifts the lock.
  const unlock = await route("account/security/challenge").POST(req("POST", "/api/account/security/challenge", owner, { discordId: OWNER, token: codeAt() }))
  assert.equal(unlock.status, 200)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 0)
  state.clock += 60_000
  const fresh = await login(true)
  assert.equal((await challenge(fresh, codeAt())).status, 200)
})

test("R6-1: only a successful sign-in resets the consecutive count", async () => {
  const owner = await login(true)
  assert.equal((await challenge(owner, codeAt())).status, 200)
  const attacker = await login(true)
  for (let i = 0; i < 3; i += 1) await challenge(attacker, wrongCode())
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 3)
  // A valid code for another purpose (turning 2FA off) does not reset it.
  state.clock += 30_000
  const off = await route("account/security").PUT(req("PUT", "/api/account/security", owner, { discordId: OWNER, twoFactorEnabled: false, code: codeAt() }))
  assert.equal(off.status, 200)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 3)
  tables.userSecurity[0].twoFactorEnabled = true
  tables.userSecurity[0].twoFactorSecret = SECRET
  state.clock += 30_000
  const next = await login(true)
  assert.equal((await challenge(next, codeAt())).status, 200)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 0)
})

test("R6-1: staff can lift the hard lock", async () => {
  const STAFF = "999999999999999999"
  const staffToken = "staff-session-token"
  tables.userSession.push({ id: "staff-s", discordId: STAFF, sessionHash: hashSessionToken(staffToken), revokedAt: null, twoFactorPending: false, twoFactorFailedAttempts: 0, lastActive: new Date() })
  tables.userSecurity[0].twoFactorConsecutiveFailures = 100
  tables.userSecurity[0].twoFactorLockedUntil = new Date(state.clock + 86_400_000)
  const unlock = (token: string, discordId: string) =>
    route("admin/users/two-factor-unlock").POST(
      new NextRequest(
        new Request("https://vectobeat.example/api/admin/users/two-factor-unlock", {
          method: "POST",
          headers: { cookie: `discord_token=${token}; discord_user_id=${discordId}`, "content-type": "application/json" },
          body: JSON.stringify({ discordId, targetId: OWNER }),
        }),
      ),
    )
  patch(db as Record<string, unknown>, "getUserRole", async (id: string) => (id === STAFF ? "admin" : "member"))
  const member = await login(false)
  assert.equal((await unlock(member, OWNER)).status, 403)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 100)
  assert.equal((await unlock(staffToken, STAFF)).status, 200)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 0)
  assert.equal(tables.userSecurity[0].twoFactorLockedUntil, null)
  const owner = await login(true)
  assert.equal((await challenge(owner, codeAt())).status, 200)
})
