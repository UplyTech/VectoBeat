/** What the tests "two-factor-secret-encryption" share. */
import test from "node:test"
import { NextRequest } from "next/server"
import { authenticator } from "../authenticator"
import { createFakePrisma, type Row } from "../fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

process.env.SKIP_BOT_STATUS = "1"
process.env.TWO_FACTOR_ENCRYPTION_KEY = "two-factor-test-key-not-a-real-secret"
export const encryption = require("@/lib/encryption") as typeof import("@/lib/encryption")
export const { openTwoFactorSecret, sealTwoFactorSecret } = require("@/lib/two-factor-secret") as typeof import("@/lib/two-factor-secret")
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
export const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
export const route = (path: string) => require(`@/app/api/${path}/route`) as Record<string, (req: NextRequest) => Promise<Response>>
export const OWNER = "888888888888888888"
export const tables: Record<string, Row[]> = {}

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

export const session = (token: string, pending: boolean) => {
  tables.userSession.push({ id: `s-${token}`, discordId: OWNER, sessionHash: hashSessionToken(token), revokedAt: null, twoFactorPending: pending, twoFactorFailedAttempts: 0, lastActive: new Date(clock) })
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

export const code = (secret: string) => authenticator.clone({ epoch: clock }).generate(secret)
export const stored = () => String(tables.userSecurity[0]?.twoFactorSecret ?? "")

export const sealV1 = (secret: string) => {
  const sealed = encryption.encryptTextWithKey(secret, encryption.deriveEncryptionKey(String(process.env.TWO_FACTOR_ENCRYPTION_KEY)))!
  return `enc:v1:${sealed.iv}:${sealed.tag}:${sealed.payload}`
}
