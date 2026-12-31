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
import { decodeState } from "@/lib/login-state"
import { createFakePrisma, type Row } from "./fake-prisma"
import { installDiscordStub, returnFromDiscord } from "./discord-stub"

process.env.SKIP_BOT_STATUS = "1"

 
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const callback = require("@/app/api/auth/discord/callback/route") as { GET: (req: NextRequest) => Promise<Response> }
 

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
  const res = await callback.GET(returnFromDiscord(state, extra))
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

const login = require("@/app/api/auth/discord/login/route") as { GET: (req: NextRequest) => Promise<Response> }
const start = async (query: string, cookie = "") => {
  const res = await login.GET(new NextRequest(new Request(`https://vectobeat.example/api/auth/discord/login${query}`, { headers: { cookie } })))
  const address = new URL(String(res.headers.get("location")))
  return { address, state: decodeState(address.searchParams.get("state"))!, cookie: String(res.headers.get("set-cookie")).split(";")[0] }
}
const comeBack = async (state: string, cookie: string, extra = "") => {
  const res = await callback.GET(new NextRequest(new Request(`https://vectobeat.example/api/auth/discord/callback?code=abc&state=${encodeURIComponent(state)}${extra}`, { headers: { cookie } })))
  return { location: new URL(String(res.headers.get("location"))), signedIn: String(res.headers.get("set-cookie")).includes("discord_token=") }
}

test("nobody is signed in with a login that another browser began", async () => {
  const mine = await start("?state=%2Faccount")
  assert.ok(!mine.address.href.includes(mine.cookie.split("=")[1]), "the secret must not leave the browser")
  const own = await comeBack(mine.address.searchParams.get("state")!, mine.cookie)
  assert.deepEqual([own.signedIn, own.location.pathname], [true, "/account"])

  const foreign = await start("")
  for (const [state, cookie] of [[foreign.address.searchParams.get("state")!, mine.cookie], [foreign.address.searchParams.get("state")!, ""], ["/account", mine.cookie], ["", mine.cookie]]) {
    const back = await comeBack(state, cookie)
    assert.equal(back.signedIn, false)
    assert.equal(back.location.pathname, "/login")
  }
  assert.equal((await comeBack("/account", "")).location.searchParams.get("next"), "/account")
  assert.equal((await comeBack("//evil.example/x", "")).location.searchParams.get("next"), null)
})

test("two tabs can sign in one after the other", async () => {
  const first = await start("")
  const second = await start("", first.cookie)
  assert.equal((await comeBack(first.address.searchParams.get("state")!, second.cookie)).signedIn, true)
  assert.equal((await comeBack(second.address.searchParams.get("state")!, second.cookie)).signedIn, true)
})

test("the invite adds the bot, signs in and ends on /welcome", async () => {
  const { address, state, cookie } = await start("?invite=1&guild_id=42")
  assert.match(address.searchParams.get("scope")!, /identify guilds email bot applications\.commands/)
  assert.equal(address.searchParams.get("guild_id"), "42")
  assert.ok(Number(address.searchParams.get("permissions")) > 0)
  assert.equal(state.u, "/welcome")
  const back = await comeBack(address.searchParams.get("state")!, cookie, "&guild_id=42")
  assert.deepEqual([back.signedIn, back.location.pathname, back.location.searchParams.get("guild")], [true, "/welcome", "42"])
  // An invite link from a bot list knows no browser of ours: the bot is there, signing in comes next.
  const listed = await comeBack("/welcome", "", "&guild_id=42")
  assert.deepEqual([listed.signedIn, listed.location.pathname, listed.location.searchParams.get("next")], [false, "/login", "/welcome?guild=42"])
  process.env.NEXT_PUBLIC_INVITE_TO_WELCOME = "0"
  assert.equal((await start("?invite=1")).state.u, undefined)
  delete process.env.NEXT_PUBLIC_INVITE_TO_WELCOME
})
