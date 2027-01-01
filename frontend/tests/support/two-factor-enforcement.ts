/** What the tests "two-factor-enforcement" share. */
import test from "node:test"
import https from "node:https"
import http from "node:http"
import { NextRequest } from "next/server"
import { authenticator } from "../authenticator"
import { tables, fakePrisma } from "./two-factor/fake-db"

export { tables } from "./two-factor/fake-db"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;

(https as unknown as Record<string, unknown>).request = blocked
;

(http as unknown as Record<string, unknown>).request = blocked

// fetch (Discord guild list, bot status) does not go through http.request.
globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

process.env.SKIP_BOT_STATUS = "1"
export const { openTwoFactorSecret } = require("@/lib/two-factor-secret") as typeof import("@/lib/two-factor-secret")
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
export const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
export const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
export const { verifyRequestForUser } = require("@/lib/auth") as typeof import("@/lib/auth")
const nextHeaders = require("next/headers") as Record<string, unknown>
export const route = (path: string) => require(`@/app/api/${path}/route`) as Record<string, (req: NextRequest) => Promise<Response>>
export const OWNER = "111111111111111111"
export const SECRET = authenticator.generateSecret()

// ---------------------------------------------------------------- clock
const realNow = Date.now

/** What a test may change. */
export const state: { clock: number } = { clock: Date.UTC(2026, 10, 18, 12, 0, 0) }

export const codeAt = (offsetSteps = 0) => authenticator.clone({ epoch: state.clock + offsetSteps * 30_000 }).generate(SECRET)

export const wrongCode = () => {
  const right = codeAt()
  return String((Number(right) + 1) % 1_000_000).padStart(6, "0")
}

const originals: Array<[Record<string, unknown>, string, unknown]> = []

export const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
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
      twoFactorConsecutiveFailures: 0,
      twoFactorLockedUntil: null,
      twoFactorLastStep: null,
      lastPasswordChange: null,
    },
  ]
  tables.userBackupCode = []
  state.clock = Date.UTC(2026, 10, 18, 12, 0, 0)
  Date.now = () => state.clock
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

export const login = async (pending: boolean) => {
  tokenCounter += 1
  const token = `discord-access-token-${tokenCounter}`
  await db.recordLoginSession({ discordId: OWNER, sessionHash: hashSessionToken(token), userAgent: `ua-${tokenCounter}`, ipAddress: null, location: null, twoFactorPending: pending })
  return token
}

export const req = (method: string, url: string, token: string, body?: unknown) =>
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

export const challenge = (token: string, code: string) =>
  route("account/security/challenge").POST(req("POST", "/api/account/security/challenge", token, { discordId: OWNER, token: code }))

// ---------------------------------------------------------------- R6-1: consecutive failures per account
export const failUntilRefused = async () => {
  // One attacker round: fresh Discord login, wrong codes until refused.
  const session = await login(true)
  for (let i = 0; i < 6; i += 1) {
    const res = await challenge(session, wrongCode())
    if (res.status !== 400) return res
  }
  return null
}
