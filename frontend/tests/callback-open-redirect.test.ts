/**
 * R7-3: the Discord callback follows the `state` redirect only to the site
 * itself (a path with exactly one leading slash) or to an allowed origin.
 * Protocol-relative values such as `//evil.example/x`, backslash tricks and
 * paths that the URL parser turns into another host are refused; the
 * callback then uses its default target.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import { installDiscordStub } from "./discord-stub"

process.env.SKIP_BOT_STATUS = "1"

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const callback = require("@/app/api/auth/discord/callback/route") as { GET: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "181818181818181818"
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
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, username: "owner", guilds: [] }))
  installDiscordStub({ id: OWNER, username: "owner", email: "owner@example.test", verified: true }, "open-redirect-access-token")
})
test.afterEach(() => {
  globalThis.fetch = realFetch
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const target = async (state: string, extra: Record<string, string> = {}) => {
  const url = new URL("https://vectobeat.example/api/auth/discord/callback")
  url.searchParams.set("code", "abc")
  url.searchParams.set("state", state)
  for (const [name, value] of Object.entries(extra)) url.searchParams.set(name, value)
  const res = await callback.GET(new NextRequest(new Request(url)))
  return new URL(String(res.headers.get("location")))
}

test("a path on the site is followed", async () => {
  const location = await target("/account?tab=security")
  assert.equal(location.pathname, "/account")
  assert.equal(location.searchParams.get("tab"), "security")
  assert.notEqual(location.hostname, "evil.example")
})

test("protocol-relative and disguised hosts are refused", async () => {
  for (const state of ["//evil.example/x", "/\\evil.example/x", "/\t/evil.example/x", "\\\\evil.example/x", "https://evil.example/x"]) {
    const location = await target(state)
    assert.notEqual(location.hostname, "evil.example", `state ${JSON.stringify(state)} redirected off-site`)
    assert.equal(location.pathname, "/control-panel", `state ${JSON.stringify(state)} did not fall back to the default`)
  }
})

test("after inviting the bot, /welcome learns which server it was", async () => {
  const location = await target("/welcome", { guild_id: "900000000000000001" })
  assert.equal(location.pathname, "/welcome")
  assert.equal(location.searchParams.get("guild"), "900000000000000001")
  assert.equal((await target("/welcome", { guild_id: "1&x=//evil.example" })).searchParams.get("guild"), null)
  assert.equal((await target("/account", { guild_id: "900000000000000001" })).searchParams.get("guild"), null)
})

test("with two factors the target waits until the code is entered", async () => {
  patch(db, "getUserSecurity", async () => ({ twoFactorEnabled: true }))
  const location = await target("/welcome?guild=42")
  assert.equal(location.pathname, "/two-factor")
  assert.equal(location.searchParams.get("next"), "/welcome?guild=42")
  assert.equal((await target("//evil.example/x")).searchParams.get("next"), null)
})

test("the invite link comes back to /welcome through the login address", () => {
  const config = require.resolve("@/lib/config")
  const invite = (value?: string) => {
    if (value === undefined) delete process.env.NEXT_PUBLIC_INVITE_TO_WELCOME
    else process.env.NEXT_PUBLIC_INVITE_TO_WELCOME = value
    delete require.cache[config]
    return new URL((require("@/lib/config") as typeof import("@/lib/config")).DISCORD_BOT_INVITE_URL).searchParams
  }
  assert.equal(invite().get("state"), "/welcome")
  assert.equal(invite("0").get("state"), null)
  assert.ok(invite().get("redirect_uri")!.endsWith("/api/auth/discord/callback"))
  assert.equal(invite().get("redirect_uri"), invite("0").get("redirect_uri"))
  delete process.env.NEXT_PUBLIC_INVITE_TO_WELCOME
})
