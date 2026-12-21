/**
 * Review M9 (owner decision 19.11.2026): a sign-in row is written after each
 * completed sign-in, with shortened data. The user reads only their own rows,
 * staff read others' rows with an audit entry, server admins of a guild see
 * no sign-ins of other people. The database is an in-memory stand-in;
 * network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import { handlerReachesCheck, type GuardSpec } from "./route-handler-auth"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch
process.env.SKIP_BOT_STATUS = "1"

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const twoFactorCheck = require("@/lib/two-factor-check") as Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const loginEvents = require("@/lib/login-events") as typeof import("@/lib/login-events")
const ownRoute = require("@/app/api/account/security/login-events/route") as { GET: (req: NextRequest) => Promise<Response> }
const staffRoute = require("@/app/api/admin/users/login-events/route") as { GET: (req: NextRequest) => Promise<Response> }
const challengeRoute = require("@/app/api/account/security/challenge/route") as { POST: (req: NextRequest) => Promise<Response> }
const accessRoute = require("@/app/api/control-panel/security/access/route") as { GET: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const ME = "121212121212121212"
const OTHER = "343434343434343434"
const STAFF = "565656565656565656"
const GUILD = "787878787878787878"
const TOKENS: Record<string, string> = { [ME]: "token-me", [OTHER]: "token-other", [STAFF]: "token-staff" }

const tables: Record<string, Row[]> = {}
const fake = createFakePrisma(tables)
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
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

const get = (path: string, as: string) =>
  new NextRequest(
    new Request(`https://vectobeat.example${path}`, {
      headers: { cookie: `discord_token=${TOKENS[as]}; discord_user_id=${as}` },
    }),
  )

test("IP, place and browser are shortened before they are stored", () => {
  assert.equal(loginEvents.truncateIp("203.0.113.77"), "203.0.113.0")
  assert.equal(loginEvents.truncateIp("::ffff:198.51.100.9"), "198.51.100.0")
  assert.equal(loginEvents.truncateIp("2001:db8:abcd:12:3456::1"), "2001:db8:abcd::/48")
  assert.equal(loginEvents.truncateIp("2001:db8::1"), "2001:db8:0::/48")
  assert.equal(loginEvents.truncateIp("unknown"), null)
  assert.equal(loginEvents.truncateIp("not-an-ip"), null)
  const headers = new Headers({ "cf-ipcountry": "de", "cf-ipcity": "Itzehoe", "cf-region": "Schleswig-Holstein", "cf-postal-code": "25524" })
  assert.equal(loginEvents.loginLocation(headers), "Itzehoe, DE")
  assert.equal(loginEvents.loginLocation(new Headers({ "cf-ipcountry": "XX" })), null)
  assert.equal(loginEvents.loginLocation(new Headers({ "x-vercel-ip-city": "Elsewhere" })), null, "only Cloudflare headers")
  assert.equal(
    loginEvents.shortenUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0"),
    "Firefox 132 on Windows",
  )
  assert.equal(
    loginEvents.shortenUserAgent("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.39 Mobile Safari/537.36"),
    "Chrome 131 on Android",
  )
  assert.equal(loginEvents.shortenUserAgent("curl/8.4.0"), "curl")
})

test("a completed 2FA sign-in writes one shortened row; a re-check of a confirmed session writes none", async () => {
  tables.userLoginEvent = []
  patch(twoFactorCheck, "checkTwoFactorCode", async () => ({ ok: true }))
  patch(db, "markSessionTwoFactorVerified", async () => true)
  const challenge = () =>
    challengeRoute.POST(
      new NextRequest(
        new Request("https://vectobeat.example/api/account/security/challenge", {
          method: "POST",
          headers: {
            cookie: `discord_token=${TOKENS[ME]}; discord_user_id=${ME}`,
            "content-type": "application/json",
            "x-forwarded-for": "203.0.113.77",
            "cf-ipcountry": "DE",
            "cf-ipcity": "Berlin",
            "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0",
          },
          body: JSON.stringify({ discordId: ME, token: "123456" }),
        }),
      ),
    )
  tables.userSession.find((row) => row.discordId === ME)!.twoFactorPending = true
  assert.equal((await challenge()).status, 200)
  assert.equal(tables.userLoginEvent.length, 1)
  const [row] = tables.userLoginEvent
  assert.equal(row.discordId, ME)
  assert.equal(row.ipAddress, "203.0.113.0")
  assert.equal(row.location, "Berlin, DE")
  assert.equal(row.userAgent, "Firefox 132 on Windows")

  tables.userSession.find((row) => row.discordId === ME)!.twoFactorPending = false
  assert.equal((await challenge()).status, 200)
  assert.equal(tables.userLoginEvent.length, 1, "a confirmed session is not a new sign-in")
})

test("the Discord login writes the row itself only when 2FA is off", () => {
  const source = fs.readFileSync("app/api/auth/discord/callback/route.ts", "utf8")
  assert.match(source, /if \(!security\.twoFactorEnabled\) \{\s*await recordUserLogin\(request, userData\.id\)/)
  assert.equal(source.match(/recordUserLogin\(/g)?.length, 1)
})

test("the user sees only their own sign-ins", async () => {
  const res = await ownRoute.GET(get(`/api/account/security/login-events?discordId=${ME}`, ME))
  assert.equal(res.status, 200)
  const { events } = await res.json()
  assert.deepEqual(events.map((event: { id: string }) => event.id), ["mine"])
  assert.equal(events[0].ipAddress, "203.0.113.0")
})

test("a foreign discordId is refused and reveals nothing", async () => {
  const res = await ownRoute.GET(get(`/api/account/security/login-events?discordId=${OTHER}`, ME))
  assert.equal(res.status, 401)
  assert.doesNotMatch(await res.text(), /198\.51\.100|Hamburg/)
  const anonymous = await ownRoute.GET(new NextRequest(new Request(`https://vectobeat.example/api/account/security/login-events?discordId=${OTHER}`)))
  assert.equal(anonymous.status, 401)
})

test("a member cannot use the staff route", async () => {
  const res = await staffRoute.GET(get(`/api/admin/users/login-events?discordId=${ME}&targetId=${OTHER}`, ME))
  assert.equal(res.status, 403)
  assert.equal(tables.automationAction.length, 0)
})

test("staff see another account's sign-ins, and each read leaves an audit entry", async () => {
  const res = await staffRoute.GET(get(`/api/admin/users/login-events?discordId=${STAFF}&targetId=${OTHER}`, STAFF))
  assert.equal(res.status, 200)
  const { events } = await res.json()
  assert.deepEqual(events.map((event: { id: string }) => event.id), ["theirs"])
  assert.equal(tables.automationAction.length, 1)
  const entry = tables.automationAction[0]
  assert.equal(entry.action, "login_events_view")
  assert.equal(entry.guildId, `account:${OTHER}`)
  assert.equal(entry.metadata.actorId, STAFF)
  assert.equal(entry.metadata.targetId, OTHER)
})

test("without an audit entry staff see nothing", async () => {
  patch(prismaModule, "getPrismaClient", () =>
    new Proxy(fake, {
      get: (target, prop: string) =>
        prop === "automationAction"
          ? { create: async () => Promise.reject(new Error("audit table unavailable")) }
          : (target as Record<string, unknown>)[prop],
    }),
  )
  const res = await staffRoute.GET(get(`/api/admin/users/login-events?discordId=${STAFF}&targetId=${OTHER}`, STAFF))
  assert.equal(res.status, 503)
  assert.doesNotMatch(await res.text(), /198\.51\.100|Hamburg/)
})

test("a server admin's security log shows no sign-ins of other people", async () => {
  // OTHER holds the guild's paid plan; ME is a server admin with panel access.
  patch(db, "getUserSubscriptions", async (id: string) => [
    { id: "sub", discordId: id, discordServerId: GUILD, name: "Guild", tier: "enterprise", status: "active" },
  ])
  tables.subscription = [{ id: "sub", discordId: OTHER, guildId: GUILD, status: "active", tier: "enterprise" }]
  const res = await accessRoute.GET(get(`/api/control-panel/security/access?guildId=${GUILD}&discordId=${ME}`, ME))
  assert.equal(res.status, 200)
  const { logs } = await res.json()
  const logins = logs.filter((log: { type: string }) => log.type === "panel_login")
  assert.deepEqual(logins.map((log: { actorId: string }) => log.actorId), [ME])
  assert.doesNotMatch(JSON.stringify(logs), /198\.51\.100|Hamburg/)
})

test("the staff overview of users carries only the time of the last sign-in", async () => {
  tables.userProfile = [{ discordId: OTHER, username: "other", displayName: null, avatarUrl: null, guildCount: 0, lastSeen: new Date(), welcomeSentAt: null, profileSettings: null }]
  const users = await db.listAdminUsers()
  const other = users.find((user) => user.id === OTHER)
  assert.ok(other?.lastLogin, "lastLogin missing")
  assert.equal(other.lastLogin.ipAddress, null)
  assert.equal(other.lastLogin.location, null)
  assert.equal(other.lastLogin.userAgent, null)
})

test("route inventory: the own route needs the user guard, the staff route the staff guard", () => {
  const userGuard: GuardSpec[] = [{ module: "@/lib/route-guards", name: "requireUser" }]
  const staffGuard: GuardSpec[] = [{ module: "@/lib/route-guards", name: "requireStaff" }]
  assert.ok(handlerReachesCheck("app/api/account/security/login-events/route.ts", "GET", userGuard))
  assert.ok(handlerReachesCheck("app/api/admin/users/login-events/route.ts", "GET", staffGuard))
  // The own route must not be a staff-only route and vice versa.
  assert.ok(!handlerReachesCheck("app/api/account/security/login-events/route.ts", "GET", staffGuard))
  const staffSource = fs.readFileSync("app/api/admin/users/login-events/route.ts", "utf8")
  assert.ok(staffSource.indexOf("recordAccountSecurityAudit(") < staffSource.indexOf("loginEventsFor(targetId)"), "audit first")
})

test("sign-in rows are deleted after 90 days", async () => {
  const { RETENTION } = await import("@/lib/retention")
  assert.equal(RETENTION.loginEventDays, 90)
})
