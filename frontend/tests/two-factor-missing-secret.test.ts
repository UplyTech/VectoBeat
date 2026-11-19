/**
 * R6-6: accounts with 2FA marked on but without a secret (possible before
 * round 6 via PUT without a code) cannot pass any challenge. They fall back
 * to "2FA off, set it up again" instead of being locked out:
 * - at runtime getUserSecurity reports 2FA off and setup required,
 * - the Discord login creates a normal session for them,
 * - the migration turns 2FA off for these rows, marks them and releases
 *   their pending sessions.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import { installDiscordStub } from "./discord-stub"

process.env.SKIP_BOT_STATUS = "1"

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const callback = require("@/app/api/auth/discord/callback/route") as { GET: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "777777777777777777"
const tables: Record<string, Row[]> = {}
const fake = createFakePrisma(tables)
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
const realFetch = globalThis.fetch

test.beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key]
  tables.userSecurity = [{ discordId: OWNER, twoFactorEnabled: true, twoFactorSecret: null, loginAlerts: true }]
  tables.userSession = []
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "owner", guilds: [] }))
  installDiscordStub({ id: OWNER, username: "owner", verified: true, email: "owner@example.test" }, "owner-token")
})
test.afterEach(() => {
  globalThis.fetch = realFetch
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

test("2FA on without a secret counts as off and asks for a new setup", async () => {
  const security = await db.getUserSecurity(OWNER)
  assert.equal(security.twoFactorEnabled, false)
  assert.equal((security as { twoFactorSetupRequired?: boolean }).twoFactorSetupRequired, true)
})

test("the Discord login gives such an account a usable session instead of a challenge it cannot pass", async () => {
  const res = await callback.GET(new NextRequest(new Request("https://vectobeat.example/api/auth/discord/callback?code=abc")))
  assert.ok(res.status >= 300 && res.status < 400)
  assert.ok(!String(res.headers.get("location")).includes("/two-factor"), "sent to a challenge without a secret")
  assert.equal(await db.resolveSessionState(OWNER, hashSessionToken("owner-token")), "active")
})

test("a migration turns 2FA off where the secret is missing, marks the account and releases its pending sessions", () => {
  const dir = path.join("prisma", "migrations")
  const sql = fs
    .readdirSync(dir)
    .filter((name) => name > "20261118120000")
    .map((name) => fs.readFileSync(path.join(dir, name, "migration.sql"), "utf8"))
    .join("\n")
  const flat = sql.replace(/\s+/g, " ")
  assert.match(flat, /ADD COLUMN `two_factor_setup_required` BOOLEAN NOT NULL DEFAULT false/)
  assert.match(
    flat,
    /UPDATE `user_security` SET `two_factor_enabled` = false, `two_factor_setup_required` = true WHERE `two_factor_enabled` = true AND \(`two_factor_secret` IS NULL OR `two_factor_secret` = ''\)/,
  )
  // Sessions first: their condition still sees two_factor_enabled = true.
  const releaseSessions = flat.search(
    /SET s\.`two_factor_pending` = false WHERE u\.`two_factor_enabled` = true AND \(u\.`two_factor_secret` IS NULL OR u\.`two_factor_secret` = ''\)/,
  )
  assert.ok(releaseSessions >= 0, "pending sessions of these accounts are not released")
  assert.ok(releaseSessions < flat.indexOf("SET `two_factor_enabled` = false"), "sessions are released after 2FA was already turned off")
})
