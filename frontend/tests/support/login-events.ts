/** What the tests "login-events" share. */
import test from "node:test"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "../fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

process.env.SKIP_BOT_STATUS = "1"
export const prismaModule = require("@/lib/prisma") as Record<string, unknown>
export const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
export const twoFactorCheck = require("@/lib/two-factor-check") as Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
export const loginEvents = require("@/lib/login-events") as typeof import("@/lib/login-events")
export const ownRoute = require("@/app/api/account/security/login-events/route") as { GET: (req: NextRequest) => Promise<Response> }
export const staffRoute = require("@/app/api/admin/users/login-events/route") as { GET: (req: NextRequest) => Promise<Response> }
export const challengeRoute = require("@/app/api/account/security/challenge/route") as { POST: (req: NextRequest) => Promise<Response> }
export const accessRoute = require("@/app/api/control-panel/security/access/route") as { GET: (req: NextRequest) => Promise<Response> }
export const ME = "121212121212121212"
export const OTHER = "343434343434343434"
export const STAFF = "565656565656565656"
export const GUILD = "787878787878787878"
export const TOKENS: Record<string, string> = { [ME]: "token-me", [OTHER]: "token-other", [STAFF]: "token-staff" }
export const tables: Record<string, Row[]> = {}
export const fake = createFakePrisma(tables)
const originals: Array<[Record<string, unknown>, string, unknown]> = []

export const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key]
  tables.userSession = Object.entries(TOKENS).map(([discordId, token]) => ({
    id: `s-${discordId}`,
    discordId,
    sessionHash: hashSessionToken(token),
    revokedAt: null,
    twoFactorPending: false,
    twoFactorFailedAttempts: 0,
    lastActive: new Date(),
  }))
  tables.userLoginEvent = [
    { id: "mine", discordId: ME, sessionId: null, ipAddress: "203.0.113.0", userAgent: "Firefox 132 on Windows", location: "Berlin, DE", notified: false, createdAt: new Date("2026-11-18T10:00:00Z") },
    { id: "theirs", discordId: OTHER, sessionId: null, ipAddress: "198.51.100.0", userAgent: "Chrome 131 on Android", location: "Hamburg, DE", notified: false, createdAt: new Date("2026-11-18T11:00:00Z") },
  ]
  tables.automationAction = []
  tables.apiTokenEvent = []
  tables.userProfile = []
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: id, guilds: [{ id: GUILD, name: "Guild", isAdmin: true }] }))
  patch(db, "getUserRole", async (id: string) => (id === STAFF ? "admin" : "member"))
})

test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

export const get = (path: string, as: string) =>
  new NextRequest(
    new Request(`https://vectobeat.example${path}`, {
      headers: { cookie: `discord_token=${TOKENS[as]}; discord_user_id=${as}` },
    }),
  )
