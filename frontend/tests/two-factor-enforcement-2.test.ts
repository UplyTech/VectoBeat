import test from "node:test"
import assert from "node:assert/strict"
import { authenticator } from "./authenticator"
import { sourceOf } from "./sources"
import { login, challenge, wrongCode, state, tables, codeAt, route, req, OWNER, openTwoFactorSecret, SECRET, db, hashSessionToken } from "./support/two-factor-enforcement"

test("the account window expires, the count of failures in a row does not", async () => {
  for (let s = 0; s < 3; s += 1) {
    const session = await login(true)
    for (let i = 0; i < 3; i += 1) await challenge(session, wrongCode())
  }
  state.clock += 15 * 60_000 + 1_000
  const session = await login(true)
  assert.equal((await challenge(session, wrongCode())).status, 400)
  assert.equal(tables.userSecurity[0].twoFactorFailedAttempts, 1, "the window did not start over")
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 10, "failures in a row were forgotten")
  state.clock += 15 * 60_000 + 1_000
  const owner = await login(true)
  assert.equal((await challenge(owner, codeAt())).status, 200)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 0)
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
  state.clock += 30_000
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
  state.clock += 30_000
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
  const source = sourceOf("app/api/auth/discord/callback/route.ts")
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
  const earlier = authenticator.clone({ epoch: state.clock }).generate(first.secret)
  const verify = (code: string) => route("account/security/verify").POST(req("POST", "/api/account/security/verify", token, { discordId: OWNER, token: code }))
  assert.equal((await verify(earlier)).status, 400)
  assert.equal(tables.userSecurity[0].twoFactorEnabled, false)
  assert.equal((await verify(authenticator.clone({ epoch: state.clock }).generate(second.secret))).status, 200)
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
    req("POST", "/api/account/security/verify", current, { discordId: OWNER, token: authenticator.clone({ epoch: state.clock }).generate(secret) }),
  )
  assert.equal(ok.status, 200)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(current)), "active")
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(stolen)), null)
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken(other)), null)
})
