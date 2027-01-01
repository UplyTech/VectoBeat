/** What the tests "two-factor-backup-codes" share. */
import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import { NextRequest } from "next/server"
import { authenticator } from "../authenticator"
import { createFakePrisma, type Row } from "../fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

process.env.SKIP_BOT_STATUS = "1"
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
export const { encryptText } = require("@/lib/encryption") as typeof import("@/lib/encryption")
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
export const route = (path: string) => require(`@/app/api/${path}/route`) as Record<string, (req: NextRequest) => Promise<Response>>
export const OWNER = "121212121212121212"
const SECRET = authenticator.generateSecret()
export const tables: Record<string, Row[]> = {}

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

export const session = (pending: boolean) => {
  counter += 1
  const token = `backup-token-${counter}`
  tables.userSession.push({ id: `s-${counter}`, discordId: OWNER, sessionHash: hashSessionToken(token), revokedAt: null, twoFactorPending: pending, twoFactorFailedAttempts: 0, lastActive: new Date() })
  return token
}

export const req = (method: string, url: string, token: string, body?: unknown) =>
  new NextRequest(
    new Request(`https://vectobeat.example${url}`, {
      method,
      headers: { cookie: `discord_token=${token}; discord_user_id=${OWNER}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
  )

export const challenge = (token: string, code: string) =>
  route("account/security/challenge").POST(req("POST", "/api/account/security/challenge", token, { discordId: OWNER, token: code }))

export const state = (token: string) => db.resolveSessionState(OWNER, hashSessionToken(token))
export const totp = (secret = SECRET) => authenticator.generate(secret)

export const mint = (token: string, code?: string) =>
  route("account/security/backup-codes").POST(
    req("POST", "/api/account/security/backup-codes", token, { discordId: OWNER, ...(code !== undefined ? { code } : {}) }),
  )

export const regenerate = async () => {
  // Each regeneration needs a fresh TOTP step (replay guard).
  tables.userSecurity[0].twoFactorLastStep = null
  const res = await mint(session(false), totp())
  assert.equal(res.status, 200)
  const { codes } = (await res.json()) as { codes: string[] }
  assert.equal(codes.length, 10)
  return codes
}
