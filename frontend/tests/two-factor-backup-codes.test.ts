/**
 * R6-12: backup codes (the repo generates ten per account) are accepted in
 * the 2FA challenge, once each, and are stored hashed (salted scrypt), not
 * reversibly encrypted. They share the challenge's attempt limits. Codes
 * stored encrypted before this change are still accepted once.
 *
 * R7-2: new codes only while 2FA is on and with a valid current TOTP code;
 * turning 2FA on or off deletes all codes, so codes minted before (by
 * someone with an earlier session) never pass the challenge.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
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
const { encryptText } = require("@/lib/encryption") as typeof import("@/lib/encryption")
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const route = (path: string) => require(`@/app/api/${path}/route`) as Record<string, (req: NextRequest) => Promise<Response>>
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "121212121212121212"
const SECRET = authenticator.generateSecret()
const tables: Record<string, Row[]> = {}
const fake = createFakePrisma(tables, {
  userBackupCode: { usedAt: null, encryptedCode: null, iv: null, authTag: null, codeHash: null },
})
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key]
  tables.userSecurity = [
    { discordId: OWNER, twoFactorEnabled: true, twoFactorSecret: SECRET, loginAlerts: true, twoFactorFailedAttempts: 0, twoFactorConsecutiveFailures: 0, twoFactorLockedUntil: null, twoFactorLastStep: null, twoFactorWindowStart: null },
  ]
  tables.userSession = []
  tables.userBackupCode = []
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "owner", guilds: [] }))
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
  const token = `backup-token-${counter}`
  tables.userSession.push({ id: `s-${counter}`, discordId: OWNER, sessionHash: hashSessionToken(token), revokedAt: null, twoFactorPending: pending, twoFactorFailedAttempts: 0, lastActive: new Date() })
  return token
}
const req = (method: string, url: string, token: string, body?: unknown) =>
  new NextRequest(
    new Request(`https://vectobeat.example${url}`, {
      method,
      headers: { cookie: `discord_token=${token}; discord_user_id=${OWNER}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
  )
const challenge = (token: string, code: string) =>
  route("account/security/challenge").POST(req("POST", "/api/account/security/challenge", token, { discordId: OWNER, token: code }))
const state = (token: string) => db.resolveSessionState(OWNER, hashSessionToken(token))

const totp = (secret = SECRET) => authenticator.generate(secret)
const mint = (token: string, code?: string) =>
  route("account/security/backup-codes").POST(
    req("POST", "/api/account/security/backup-codes", token, { discordId: OWNER, ...(code !== undefined ? { code } : {}) }),
  )
const regenerate = async () => {
  // Each regeneration needs a fresh TOTP step (replay guard).
  tables.userSecurity[0].twoFactorLastStep = null
  const res = await mint(session(false), totp())
  assert.equal(res.status, 200)
  const { codes } = (await res.json()) as { codes: string[] }
  assert.equal(codes.length, 10)
  return codes
}

test("new backup codes are stored hashed only", async () => {
  const codes = await regenerate()
  const stored = JSON.stringify(tables.userBackupCode)
  for (const code of codes) assert.ok(!stored.includes(code), "a backup code is stored in plaintext")
  for (const row of tables.userBackupCode) {
    assert.equal(row.encryptedCode ?? null, null, "a backup code is stored reversibly")
    assert.match(String(row.codeHash), /^scrypt\$/)
  }
  // Listing cannot show hashed codes again; the count stays visible.
  const list = await route("account/security/backup-codes").GET(req("GET", `/api/account/security/backup-codes?discordId=${OWNER}`, session(false)))
  const body = (await list.json()) as { codes: string[]; remaining: number }
  assert.deepEqual(body.codes, [])
  assert.equal(body.remaining, 10)
})

test("a backup code passes the challenge once", async () => {
  const [code] = await regenerate()
  const first = session(true)
  assert.equal((await challenge(first, code.toLowerCase().replace(/(.{5})/, "$1-"))).status, 200)
  assert.equal(await state(first), "active")
  const second = session(true)
  assert.equal((await challenge(second, code)).status, 400, "a used backup code was accepted again")
  assert.equal(await state(second), "pending")
  assert.equal(tables.userBackupCode.filter((row) => row.usedAt).length, 1)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 1)
})

test("wrong backup codes count against the session and account limits", async () => {
  await regenerate()
  const attacker = session(true)
  for (let i = 0; i < 4; i += 1) assert.equal((await challenge(attacker, "ABCDEF0123")).status, 400)
  assert.equal((await challenge(attacker, "ABCDEF0124")).status, 401)
  assert.equal(await state(attacker), null)
  assert.equal(tables.userSecurity[0].twoFactorConsecutiveFailures, 5)
})

test("a backup code stored encrypted before this change is accepted once", async () => {
  const sealed = encryptText("0A1B2C3D4E")!
  tables.userBackupCode.push({ id: "legacy", discordId: OWNER, encryptedCode: sealed.payload, iv: sealed.iv, authTag: sealed.tag, codeHash: null, usedAt: null, createdAt: new Date() })
  const first = session(true)
  assert.equal((await challenge(first, "0a1b2c3d4e")).status, 200)
  const second = session(true)
  assert.equal((await challenge(second, "0A1B2C3D4E")).status, 400)
})

test("R7-2: backup codes cannot be generated while 2FA is off", async () => {
  tables.userSecurity[0].twoFactorEnabled = false
  const res = await mint(session(false), totp())
  assert.equal(res.status, 409)
  assert.equal(tables.userBackupCode.length, 0)
})

test("R7-2: generating backup codes needs a valid current TOTP code", async () => {
  const token = session(false)
  assert.equal((await mint(token)).status, 400, "codes generated without a TOTP code")
  const right = totp()
  const wrong = String((Number(right) + 1) % 1_000_000).padStart(6, "0")
  assert.equal((await mint(token, wrong)).status, 400, "codes generated with a wrong TOTP code")
  assert.equal(tables.userBackupCode.length, 0)
  assert.equal((await mint(token, right)).status, 200)
  assert.equal(tables.userBackupCode.length, 10)
})

test("R7-2: codes minted before 2FA was turned on do not pass the challenge", async () => {
  // Codes from before: an attacker with an earlier session, or the legacy path.
  const sealed = encryptText("0A1B2C3D4E")!
  tables.userBackupCode.push({ id: "pre", discordId: OWNER, encryptedCode: sealed.payload, iv: sealed.iv, authTag: sealed.tag, codeHash: null, usedAt: null, createdAt: new Date() })
  tables.userSecurity[0].twoFactorEnabled = false
  tables.userSecurity[0].twoFactorSecret = null
  const owner = session(false)
  const setup = await route("account/security/setup").GET(req("GET", `/api/account/security/setup?discordId=${OWNER}`, owner))
  const { secret } = (await setup.json()) as { secret: string }
  const verify = await route("account/security/verify").POST(req("POST", "/api/account/security/verify", owner, { discordId: OWNER, token: totp(secret) }))
  assert.equal(verify.status, 200)
  assert.equal(tables.userBackupCode.length, 0, "turning 2FA on kept old backup codes")
  const attacker = session(true)
  assert.equal((await challenge(attacker, "0A1B2C3D4E")).status, 400)
  assert.equal(await state(attacker), "pending")
})

test("R7-2: turning 2FA off deletes the backup codes", async () => {
  await regenerate()
  tables.userSecurity[0].twoFactorLastStep = null
  const res = await route("account/security").PUT(
    req("PUT", "/api/account/security", session(false), { discordId: OWNER, twoFactorEnabled: false, code: totp() }),
  )
  assert.equal(res.status, 200)
  assert.equal(tables.userBackupCode.length, 0)
})

test("R7b-1: a migration deletes every backup code that exists before the deploy", () => {
  // Before this change the challenge did not accept backup codes, and they
  // could be minted while 2FA was off (also from a stolen session). With the
  // deploy they would become a valid factor; the owners mint new ones.
  const dir = path.join("prisma", "migrations")
  const name = fs.readdirSync(dir).find((entry) => entry.endsWith("_delete-backup-codes-from-before"))
  assert.ok(name, "no migration deletes the old backup codes")
  const sql = fs.readFileSync(path.join(dir, name, "migration.sql"), "utf8").replace(/\s+/g, " ")
  assert.match(sql, /DELETE FROM `user_backup_codes`;/)
  assert.ok(name > "20261119120000", "the codes must be deleted after the code_hash migration")
})
