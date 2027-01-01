/** The licence: who may run the website in public, and what people from outside see without one. */
import test, { afterEach } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { NextRequest } from "next/server"
import { proxy } from "@/proxy"
import { currentStanding } from "@/lib/license/current"
import { isPublicWebsite } from "@/lib/license/identity"
import { publicKeys } from "@/lib/license/keys"
import { isOwnNetwork } from "@/lib/license/own-network"
import { look, startLicence } from "@/lib/license/service"
import { licenceServer } from "./support/licence-server"

const place = Symbol.for("vectobeat.licence")
afterEach(() => { delete (globalThis as Record<symbol, unknown>)[place] })

const world = () => {
  const server = licenceServer()
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "licence-"))
  const ask = (more: Record<string, string> = {}) =>
    look({ NEXT_PUBLIC_URL: "https://music.example.org", DISCORD_CLIENT_ID: "1", VECTOBEAT_LICENSE_KEY: "VBS-TEST", LICENSE_PUBLIC_KEYS: server.publicKey, ...more }, "2.3.4", { folder, fetch: server.fetch, now: server.clock })
  return { server, folder, ask }
}

test("a licence is fetched once, stored without its key and then read from there", async () => {
  const { server, folder, ask } = world()
  assert.deepEqual(await ask(), { public: true, reason: "licensed", worry: null })
  assert.equal((await ask()).public, true)
  assert.deepEqual(server.calls, ["activate"])
  for (const file of fs.readdirSync(folder)) assert.doesNotMatch(fs.readFileSync(path.join(folder, file), "utf8"), /VBS-TEST/)
})

test("without a key nobody is asked, and another address gets nothing for a key that is in use", async () => {
  const { server, ask } = world()
  assert.equal((await ask({ VECTOBEAT_LICENSE_KEY: "" })).reason, "no_key")
  assert.deepEqual(server.calls, [])
  await ask()
  assert.deepEqual(await ask({ NEXT_PUBLIC_URL: "https://copy.example.org" }), { public: false, reason: "seat_limit", worry: "locked" })
})

test("an outage of the licence server stops nobody who has a licence, however long it lasts", async () => {
  const { server, ask } = world()
  await ask()
  server.away = true
  server.later(24 * 400)
  assert.deepEqual(await ask(), { public: true, reason: "licensed", worry: "not_checked" })
  server.away = false
  assert.equal((await ask()).worry, null)
})

test("a revoked licence ends it, an error page in between does not", async () => {
  const { server, ask } = world()
  await ask()
  server.later(24)
  server.refusal = [403, "api_error"]
  assert.equal((await ask()).public, true)
  server.refusal = [403, "ForbiddenError"]
  assert.equal((await ask()).reason, "ForbiddenError")
  Object.assign(server, { refusal: null, away: true })
  assert.deepEqual(await ask(), { public: false, reason: "unreachable", worry: "never_checked" })
})

test("only answers signed by UplyTech count", async () => {
  const { server, ask } = world()
  server.signed = false
  assert.equal((await ask()).reason, "bad_signature")
  Object.assign(server, { signed: true })
  server.foreignKey()
  assert.equal((await ask()).public, false)
  const foreign = { LICENSE_PUBLIC_KEYS: `mine:${"a".repeat(43)}` }
  assert.deepEqual(publicKeys(foreign, { lk: "b" }), { lk: "b" })
  assert.deepEqual(publicKeys({ LICENSE_PUBLIC_KEYS: "nonsense" }, {}), {})
})

test("the own network is recognised", () => {
  for (const host of ["localhost:3000", "127.0.0.1", "192.168.1.20:3050", "10.0.0.4", "172.20.0.3", "[::1]:3000", "frontend:3060", "music.local", "fd12:3456::1"]) assert.ok(isOwnNetwork(host), host)
  for (const host of ["vectobeat.uplytech.de", "8.8.8.8", "172.32.0.1", "localhost.example.org", "10.example.org", "2a01::1", ""]) assert.ok(!isOwnNetwork(host), host)
  assert.ok(isPublicWebsite({ NEXT_PUBLIC_URL: "https://music.example.org" }) && !isPublicWebsite({ NEXT_PUBLIC_URL: "http://localhost:3050" }) && !isPublicWebsite({}))
})

const open = (address: string, headers: Record<string, string> = {}) => proxy(new NextRequest(`http://frontend:3060${address}`, { headers: { host: "music.example.org", ...headers } }))

test("in local mode people from outside see one page that says why, in the own network everything works", async () => {
  assert.equal((await open("/")).status, 200, "nobody has checked yet")
  await startLicence({ NEXT_PUBLIC_URL: "http://localhost:3050" })
  assert.equal(currentStanding()?.reason, "own_network")
  const page = await open("/pricing")
  assert.equal(page.status, 503)
  assert.match(page.headers.get("x-middleware-rewrite") ?? "", /\/local-mode$/)
  assert.equal((await open("/api/stats")).status, 503)
  assert.equal((await open("/logo.png")).status, 200)
  assert.equal((await open("/", { host: "localhost:3050" })).status, 200)
  assert.equal((await open("/", { host: "localhost", "x-forwarded-host": "music.example.org" })).status, 503)
})

test("bot and website use the same public keys and the same version of the client", () => {
  const bot = fs.readFileSync(path.join(process.cwd(), "../bot/src/licensing/keys.py"), "utf8")
  const found = Object.fromEntries([...bot.split("BUILT_IN")[1].split("}")[0].matchAll(/"([\w-]+)": "([\w=-]+)"/g)].map((pair) => [pair[1], pair[2]]))
  assert.deepEqual(publicKeys({}), found)
  const version = (folder: string) => fs.readdirSync(path.join(process.cwd(), folder)).join().match(/client-(\d+\.\d+\.\d+)/)?.[1]
  assert.equal(version("vendor"), version("../bot/vendor"))
})
