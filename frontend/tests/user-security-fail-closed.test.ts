/**
 * R6-5: reading the security settings fails closed.
 * - getUserSecurity throws on a database error instead of returning the
 *   defaults (2FA off).
 * - The Discord callback does not create a usable session for a 2FA account
 *   while that read fails.
 * - updateUserSecurity writes only the fields it was given; a failed read
 *   cannot write "2FA off, no secret" back.
 * The database is an in-memory stand-in; Discord is a local stub.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import { installDiscordStub } from "./discord-stub"

process.env.SKIP_BOT_STATUS = "1"

/* eslint-disable @typescript-eslint/no-require-imports */
const { openTwoFactorSecret } = require("@/lib/two-factor-secret") as typeof import("@/lib/two-factor-secret")
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const callback = require("@/app/api/auth/discord/callback/route") as { GET: (req: NextRequest) => Promise<Response> }
const securityRoute = require("@/app/api/account/security/route") as { PUT: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "666666666666666666"
const tables: Record<string, Row[]> = {}
const base = createFakePrisma(tables)
let failSecurityRead = false
// Same client, but reads of user_security fail while failSecurityRead is set.
const fake = new Proxy(base, {
  get: (target, prop: string) => {
    const model = target[prop]
    if (prop !== "userSecurity") return model
    return {
      ...model,
      findUnique: async (args: Row) => {
        if (failSecurityRead) throw new Error("simulated database outage")
        return model.findUnique(args)
      },
    }
  },
})

const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
const realFetch = globalThis.fetch

test.beforeEach(() => {
  failSecurityRead = false
  for (const key of Object.keys(tables)) delete tables[key]
  tables.userSecurity = [{ discordId: OWNER, twoFactorEnabled: true, twoFactorSecret: "JBSWY3DPEHPK3PXP", loginAlerts: true }]
  tables.userSession = []
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "owner", guilds: [] }))
  installDiscordStub({ id: OWNER, username: "owner", email: "owner@example.test", verified: true }, "owner-access-token")
})
test.afterEach(() => {
  globalThis.fetch = realFetch
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

test("getUserSecurity throws on a database error instead of reporting 2FA as off", async () => {
  failSecurityRead = true
  await assert.rejects(() => db.getUserSecurity(OWNER))
})

test("the Discord callback creates no usable session while the 2FA state cannot be read", async () => {
  failSecurityRead = true
  const res = await callback.GET(new NextRequest(new Request("https://vectobeat.example/api/auth/discord/callback?code=abc")))
  assert.ok(res.status >= 300 && res.status < 400)
  assert.ok(!res.headers.get("set-cookie")?.includes("discord_token=owner-access-token"), "session cookie set")
  failSecurityRead = false
  const state = await db.resolveSessionState(OWNER, hashSessionToken("owner-access-token"))
  assert.notEqual(state, "active", "an active session was created without the 2FA check")
})

test("a settings change during a failed read does not turn 2FA off or drop the secret", async () => {
  const token = "owner-session-token"
  tables.userSession.push({ id: "s1", discordId: OWNER, sessionHash: hashSessionToken(token), revokedAt: null, twoFactorPending: false, lastActive: new Date() })
  failSecurityRead = true
  await securityRoute.PUT(
    new NextRequest(
      new Request("https://vectobeat.example/api/account/security", {
        method: "PUT",
        headers: { cookie: `discord_token=${token}; discord_user_id=${OWNER}`, "content-type": "application/json" },
        body: JSON.stringify({ discordId: OWNER, loginAlerts: false }),
      }),
    ),
  )
  assert.equal(tables.userSecurity[0].twoFactorEnabled, true)
  assert.equal(openTwoFactorSecret(String(tables.userSecurity[0].twoFactorSecret)).secret, "JBSWY3DPEHPK3PXP")
})

test("updateUserSecurity writes only the given fields", async () => {
  await db.updateUserSecurity(OWNER, { loginAlerts: false })
  assert.equal(tables.userSecurity[0].loginAlerts, false)
  assert.equal(tables.userSecurity[0].twoFactorEnabled, true)
  assert.equal(openTwoFactorSecret(String(tables.userSecurity[0].twoFactorSecret)).secret, "JBSWY3DPEHPK3PXP")
})
