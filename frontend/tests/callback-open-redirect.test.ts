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

const target = async (state: string) => {
  const url = new URL("https://vectobeat.example/api/auth/discord/callback")
  url.searchParams.set("code", "abc")
  url.searchParams.set("state", state)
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
