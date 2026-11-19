/**
 * R6-3: the Discord access token is the session token. It must not travel
 * in a URL, where browser history, proxy logs and the page-view tracker
 * pick it up.
 * - The callback sets it only as an HttpOnly cookie; the redirect URL has
 *   no token, email or phone.
 * - A client without a stored token sends "Bearer null" or nothing; the
 *   server then uses the cookie.
 * - The tracker sends the path without query string; the server strips
 *   query strings from path and referrer before storing them.
 * - A migration removes query strings already stored in site_page_views.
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
const { extractBearerToken } = require("@/lib/auth") as typeof import("@/lib/auth")
const callback = require("@/app/api/auth/discord/callback/route") as { GET: (req: NextRequest) => Promise<Response> }
const track = require("@/app/api/metrics/track/route") as { POST: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "131313131313131313"
const TOKEN = "discord-access-token-in-url-test"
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
  tables.userSecurity = []
  tables.userSession = []
  tables.sitePageView = []
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "owner", guilds: [] }))
  installDiscordStub({ id: OWNER, username: "owner", email: "owner@example.test", verified: true, phone: "+491701234567" }, TOKEN)
})
test.afterEach(() => {
  globalThis.fetch = realFetch
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

test("the callback puts the session token only into an HttpOnly cookie, not into the redirect URL", async () => {
  for (const twoFactor of [false, true]) {
    tables.userSecurity = twoFactor ? [{ discordId: OWNER, twoFactorEnabled: true, twoFactorSecret: "JBSWY3DPEHPK3PXP", loginAlerts: true }] : []
    const res = await callback.GET(new NextRequest(new Request("https://vectobeat.example/api/auth/discord/callback?code=abc")))
    const location = String(res.headers.get("location"))
    assert.ok(location.startsWith("https://"), location)
    assert.ok(!location.includes(TOKEN), "the session token is in the redirect URL")
    assert.ok(!/[?&]token=/.test(location), "a token parameter is in the redirect URL")
    assert.ok(!location.includes("owner%40example.test") && !location.includes("owner@example.test"), "the email is in the redirect URL")
    assert.ok(!location.includes("1701234567"), "the phone number is in the redirect URL")
    const cookies = res.headers.getSetCookie().join("\n")
    assert.match(cookies, new RegExp(`discord_token=${TOKEN};[^\\n]*HttpOnly`, "i"))
  }
})

test("an empty or placeholder bearer header falls back to the session cookie", () => {
  for (const header of ["Bearer null", "Bearer undefined", "Bearer ", "Bearer"]) {
    const request = new NextRequest(
      new Request("https://vectobeat.example/api/x", { headers: { authorization: header, cookie: `discord_token=${TOKEN}` } }),
    )
    assert.equal(extractBearerToken(request), TOKEN, header)
  }
  const explicit = new NextRequest(new Request("https://vectobeat.example/api/x", { headers: { authorization: "Bearer other", cookie: `discord_token=${TOKEN}` } }))
  assert.equal(extractBearerToken(explicit), "other")
})

test("the page-view tracker sends the path without its query string", () => {
  const source = fs.readFileSync("components/site-analytics.tsx", "utf8")
  assert.ok(!/searchParams/.test(source), "the tracker still reads the query string")
})

test("page views are stored without query string in path and referrer", async () => {
  const res = await track.POST(
    new NextRequest(
      new Request("https://vectobeat.example/api/metrics/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ path: `/control-panel?token=${TOKEN}&user_id=${OWNER}#top`, referrer: `https://vectobeat.example/two-factor?token=${TOKEN}` }),
      }),
    ),
  )
  assert.equal(res.status, 200)
  const stored = JSON.stringify(tables.sitePageView)
  assert.ok(!stored.includes(TOKEN), "a session token was stored")
  assert.equal(tables.sitePageView[0].path, "/control-panel")
  assert.equal(tables.sitePageView[0].referrer, "https://vectobeat.example/two-factor")
})

test("a migration removes query strings already stored in site_page_views", () => {
  const dir = path.join("prisma", "migrations")
  const sql = fs
    .readdirSync(dir)
    .filter((name) => name > "20261119120000")
    .map((name) => fs.readFileSync(path.join(dir, name, "migration.sql"), "utf8"))
    .join("\n")
    .replace(/\s+/g, " ")
  assert.match(sql, /UPDATE `site_page_views` SET `path` = SUBSTRING_INDEX\(`path`, '\?', 1\) WHERE `path` LIKE '%\?%'/)
  assert.match(sql, /SET `referrer` = SUBSTRING_INDEX\(`referrer`, '\?', 1\) WHERE `referrer` LIKE '%\?%'/)
})

test("R7-7: a migration ends every session that existed while tokens were in URLs", () => {
  // The tokens also sit in browser histories, proxy logs and database
  // backups, which cannot be mapped to sessions: every session from before
  // the deploy ends, and every user signs in once more.
  const dir = path.join("prisma", "migrations")
  const name = fs.readdirSync(dir).find((entry) => entry.endsWith("_revoke-sessions-from-token-urls"))
  assert.ok(name, "no migration revokes the sessions")
  const sql = fs.readFileSync(path.join(dir, name, "migration.sql"), "utf8").replace(/\s+/g, " ")
  assert.match(sql, /UPDATE `user_sessions` SET `revoked_at` = CURRENT_TIMESTAMP\(3\) WHERE `revoked_at` IS NULL;/)
})

test("R7b-4: the deploy docs say to stop old instances before the migrations", () => {
  // Old code still running after the migration would create sessions with
  // the token in the URL again, which the R7-7 migration does not revoke.
  for (const doc of ["../docs/operations.md", "../docs/frontend.md"]) {
    const text = fs.readFileSync(doc, "utf8")
    assert.match(text, /[Ss]top (all )?(old|running) (frontend )?instances before (running )?`npx prisma migrate deploy`/, doc)
  }
})
