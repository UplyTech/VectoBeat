/**
 * R6-10: the TOTP secret is stored encrypted (AES-256-GCM, key from
 * TWO_FACTOR_ENCRYPTION_KEY, else DATA_ENCRYPTION_KEY).
 * - setup stores only the sealed value,
 * - a plaintext value from before is still accepted and sealed on the next
 *   read,
 * - a value that cannot be decrypted (wrong key) keeps 2FA on and rejects
 *   every code: fail-closed, never "2FA off".
 *
 * R7-6: the key comes from HKDF-SHA256 with a fixed context (`enc:v2:`);
 * values sealed with the earlier SHA-256 key (`enc:v1:`) are still read and
 * sealed again with the HKDF key. GCM tags must be the full 16 bytes.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { authenticator } from "./authenticator"
import { createFakePrisma, type Row } from "./fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch
process.env.SKIP_BOT_STATUS = "1"
process.env.TWO_FACTOR_ENCRYPTION_KEY = "two-factor-test-key-not-a-real-secret"

 
const encryption = require("@/lib/encryption") as typeof import("@/lib/encryption")
const { openTwoFactorSecret, sealTwoFactorSecret } = require("@/lib/two-factor-secret") as typeof import("@/lib/two-factor-secret")
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const route = (path: string) => require(`@/app/api/${path}/route`) as Record<string, (req: NextRequest) => Promise<Response>>
 

const OWNER = "888888888888888888"
const tables: Record<string, Row[]> = {}
const fake = createFakePrisma(tables, {
  userSession: { revokedAt: null, twoFactorPending: false, twoFactorFailedAttempts: 0 },
  userSecurity: { twoFactorFailedAttempts: 0, twoFactorLockedUntil: null, twoFactorLastStep: null, twoFactorWindowStart: null },
})
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
const realNow = Date.now
let clock = Date.UTC(2026, 10, 19, 9, 0, 0)

test.beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key]
  tables.userSession = []
  tables.userSecurity = []
  clock += 10 * 60_000
  Date.now = () => clock
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "owner", guilds: [] }))
})
test.afterEach(() => {
  Date.now = realNow
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const session = (token: string, pending: boolean) => {
  tables.userSession.push({ id: `s-${token}`, discordId: OWNER, sessionHash: hashSessionToken(token), revokedAt: null, twoFactorPending: pending, twoFactorFailedAttempts: 0, lastActive: new Date(clock) })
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
const code = (secret: string) => authenticator.clone({ epoch: clock }).generate(secret)
const stored = () => String(tables.userSecurity[0]?.twoFactorSecret ?? "")

test("setup stores the secret only in sealed form and the code still works", async () => {
  const token = session("active-token", false)
  const res = await route("account/security/setup").GET(req("GET", `/api/account/security/setup?discordId=${OWNER}`, token))
  const { secret } = (await res.json()) as { secret: string }
  assert.ok(secret)
  assert.ok(!stored().includes(secret), "the plaintext secret is in the database")
  assert.match(stored(), /^enc:v2:/)
  const verify = await route("account/security/verify").POST(req("POST", "/api/account/security/verify", token, { discordId: OWNER, token: code(secret) }))
  assert.equal(verify.status, 200)
  assert.equal(tables.userSecurity[0].twoFactorEnabled, true)
})

test("a plaintext secret from before is accepted and sealed on the next read", async () => {
  const secret = authenticator.generateSecret()
  tables.userSecurity.push({ discordId: OWNER, twoFactorEnabled: true, twoFactorSecret: secret, loginAlerts: true, twoFactorFailedAttempts: 0 })
  const token = session("pending-token", true)
  const res = await route("account/security/challenge").POST(req("POST", "/api/account/security/challenge", token, { discordId: OWNER, token: code(secret) }))
  assert.equal(res.status, 200)
  assert.match(stored(), /^enc:v2:/)
  assert.ok(!stored().includes(secret))
})

test("a secret that cannot be decrypted keeps 2FA on and rejects codes", async () => {
  const secret = authenticator.generateSecret()
  tables.userSecurity.push({ discordId: OWNER, twoFactorEnabled: true, twoFactorSecret: "enc:v1:AAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAA==:AAAA", loginAlerts: true, twoFactorFailedAttempts: 0 })
  const security = await db.getUserSecurity(OWNER)
  assert.equal(security.twoFactorEnabled, true)
  const token = session("pending-token-2", true)
  const res = await route("account/security/challenge").POST(req("POST", "/api/account/security/challenge", token, { discordId: OWNER, token: code(secret) }))
  assert.notEqual(res.status, 200)
  assert.equal(tables.userSession.find((row) => row.id === "s-pending-token-2")?.twoFactorPending, true)
})

const sealV1 = (secret: string) => {
  const sealed = encryption.encryptTextWithKey(secret, encryption.deriveEncryptionKey(String(process.env.TWO_FACTOR_ENCRYPTION_KEY)))!
  return `enc:v1:${sealed.iv}:${sealed.tag}:${sealed.payload}`
}

test("R7-6: new secrets use the HKDF key, not the plain SHA-256 key", () => {
  const sealed = sealTwoFactorSecret("JBSWY3DPEHPK3PXP")
  assert.match(sealed, /^enc:v2:/)
  const [iv, tag, payload] = sealed.slice("enc:v2:".length).split(":")
  const shaKey = encryption.deriveEncryptionKey(String(process.env.TWO_FACTOR_ENCRYPTION_KEY))
  assert.equal(encryption.decryptTextWithKey({ iv, tag, payload }, shaKey), null, "sealed with the SHA-256 key")
  assert.deepEqual(openTwoFactorSecret(sealed), { secret: "JBSWY3DPEHPK3PXP", needsReseal: false })
})

test("R7-6: a secret sealed with the earlier SHA-256 key is read and sealed again", async () => {
  const secret = authenticator.generateSecret()
  assert.deepEqual(openTwoFactorSecret(sealV1(secret)), { secret, needsReseal: true })
  tables.userSecurity.push({ discordId: OWNER, twoFactorEnabled: true, twoFactorSecret: sealV1(secret), loginAlerts: true, twoFactorFailedAttempts: 0 })
  const token = session("pending-token-v1", true)
  const res = await route("account/security/challenge").POST(req("POST", "/api/account/security/challenge", token, { discordId: OWNER, token: code(secret) }))
  assert.equal(res.status, 200)
  assert.match(stored(), /^enc:v2:/)
})

test("R7-6: a shortened GCM tag is rejected", () => {
  const sealed = sealTwoFactorSecret("JBSWY3DPEHPK3PXP")
  const [iv, tag, payload] = sealed.slice("enc:v2:".length).split(":")
  const short = Buffer.from(tag, "base64").subarray(0, 4).toString("base64")
  assert.equal(openTwoFactorSecret(`enc:v2:${iv}:${short}:${payload}`).secret, null)
  const data = encryption.encryptText("payload")!
  assert.equal(encryption.decryptText({ ...data, tag: Buffer.from(data.tag, "base64").subarray(0, 8).toString("base64") }), null)
})

test("a short secret from an earlier version still works, with one step before and after", async () => {
  const { matchTwoFactorStep, generateTwoFactorSecret } = await import("@/lib/two-factor")
  // RFC 6238, appendix B: at 1111111109 the code for this secret ends in 081804.
  const rfc = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
  const time = 1111111109_000
  const step = Math.floor(time / 30_000)
  assert.equal(matchTwoFactorStep(rfc, "081804", time), step)
  assert.equal(matchTwoFactorStep(rfc, "081804", time + 30_000), step)
  assert.equal(matchTwoFactorStep(rfc, "081804", time + 61_000), null)
  const short = "JBSWY3DPEHPK3PXP"
  assert.equal(matchTwoFactorStep(short, authenticator.clone({ epoch: time }).generate(short), time), step)
  assert.equal(generateTwoFactorSecret("a").secret.length, 32)
})
