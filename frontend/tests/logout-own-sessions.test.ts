/**
 * R6-7: POST /api/logout (and /api/auth/discord/logout) ends only sessions
 * of the caller. Revoking by `sessionId` needs a confirmed session of the
 * same account; without it only the caller's own cookie session ends.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const routes = {
  "api/logout": require("@/app/api/logout/route") as { POST: (req: NextRequest) => Promise<Response> },
  "api/auth/discord/logout": require("@/app/api/auth/discord/logout/route") as { POST: (req: NextRequest) => Promise<Response> },
}
/* eslint-enable @typescript-eslint/no-require-imports */

const VICTIM = "444444444444444444"
const ATTACKER = "555555555555555555"
const tables: Record<string, Row[]> = {}
const fake = createFakePrisma(tables)
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
const session = (id: string, discordId: string, token: string, pending = false): Row => ({
  id,
  discordId,
  sessionHash: hashSessionToken(token),
  revokedAt: null,
  twoFactorPending: pending,
  lastActive: new Date(),
})

test.beforeEach(() => {
  tables.userSession = [
    session("victim-session", VICTIM, "victim-token"),
    session("victim-other", VICTIM, "victim-token-2"),
    session("attacker-session", ATTACKER, "attacker-token"),
    session("victim-pending", VICTIM, "pending-token", true),
  ]
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "u", guilds: [] }))
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const post = (path: keyof typeof routes, cookie: string, body: unknown) =>
  routes[path].POST(
    new NextRequest(
      new Request(`https://vectobeat.example/${path}`, {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    ),
  )
const revoked = (id: string) => Boolean(tables.userSession.find((row) => row.id === id)?.revokedAt)

for (const path of Object.keys(routes) as Array<keyof typeof routes>) {
  test(`${path}: a foreign account's session cannot be revoked by id`, async () => {
    // Without any session.
    await post(path, "", { discordId: VICTIM, sessionId: "victim-session" })
    assert.equal(revoked("victim-session"), false, "revoked without a session")
    // With the attacker's own valid session, claiming the victim's id.
    await post(path, `discord_token=attacker-token; discord_user_id=${ATTACKER}`, { discordId: VICTIM, sessionId: "victim-session" })
    assert.equal(revoked("victim-session"), false, "revoked with a foreign session")
    // With a session whose 2FA challenge is still open.
    await post(path, `discord_token=pending-token; discord_user_id=${VICTIM}`, { discordId: VICTIM, sessionId: "victim-session" })
    assert.equal(revoked("victim-session"), false, "revoked from a pending session")
  })

  test(`${path}: the owner can revoke another of their sessions and their own cookie session`, async () => {
    const res = await post(path, `discord_token=victim-token; discord_user_id=${VICTIM}`, { discordId: VICTIM, sessionId: "victim-other" })
    assert.equal(res.status, 200)
    assert.equal(revoked("victim-other"), true)
    assert.equal(revoked("victim-session"), false)
    await post(path, `discord_token=victim-token; discord_user_id=${VICTIM}`, {})
    assert.equal(revoked("victim-session"), true)
  })

  test(`${path}: a pending session can still end itself`, async () => {
    await post(path, `discord_token=pending-token; discord_user_id=${VICTIM}`, {})
    assert.equal(revoked("victim-pending"), true)
  })
}
