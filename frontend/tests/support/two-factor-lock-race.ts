/** What the tests "two-factor-lock-race" share. */
import test from "node:test"
import { NextRequest } from "next/server"
import { authenticator } from "../authenticator"
import { createFakePrisma, type Row } from "../fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

process.env.SKIP_BOT_STATUS = "1"
export const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const mailer = require("@/lib/mailer") as Record<string, unknown>
export const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
export const twoFactor = require("@/lib/two-factor-check") as typeof import("@/lib/two-factor-check")
const route = (path: string) => require(`@/app/api/${path}/route`) as Record<string, (req: NextRequest) => Promise<Response>>
export const OWNER = "171717171717171717"
export const SECRET = authenticator.generateSecret()
const tables: Record<string, Row[]> = {}
export const fake = createFakePrisma(tables)
export const mails: Array<{ to: string; subject: string }> = []
const originals: Array<[Record<string, unknown>, string, unknown]> = []

export const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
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

export const session = (pending: boolean) => {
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

export const wrongCode = () => String((Number(authenticator.generate(SECRET)) + 1) % 1_000_000).padStart(6, "0")
export const challenge = (token: string, code: string) => route("account/security/challenge").POST(req(token, { discordId: OWNER, token: code }))
export const security = () => tables.userSecurity[0]
