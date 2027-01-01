/**
 * Review M9 (owner decision 19.11.2026): a sign-in row is written after each
 * completed sign-in, with shortened data. The user reads only their own rows,
 * staff read others' rows with an audit entry, server admins of a guild see
 * no sign-ins of other people. The database is an in-memory stand-in;
 * network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { sourceOf } from "./sources"
import { loginEvents, tables, patch, twoFactorCheck, db, challengeRoute, TOKENS, ME, ownRoute, get, OTHER, staffRoute, STAFF, prismaModule, fake } from "./support/login-events"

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
  const source = sourceOf("app/api/auth/discord/callback/route.ts")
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
