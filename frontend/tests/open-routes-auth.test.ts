/**
 * Routes that had no check at all: 2FA settings and secret, preferences
 * (address, birth date), raw subscription records, the admin auto-queue view,
 * blog uploads, the attachment scan, plugin installs, the bot incident mirror
 * and invoice PDFs. Each refuses anonymous and foreign callers and still
 * serves the rightful one.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { sourceOf } from "./sources"
import { route, req, VICTIM, keyFor, OWNER, writes, ctx, ADMIN } from "./support/open-routes-auth"

test("2FA settings and secret only for the account itself", async () => {
  const security = route("account/security")
  assert.equal((await security.GET(req("GET", `/api/account/security?discordId=${VICTIM}`))).status, 401)
  assert.equal((await security.GET(req("GET", `/api/account/security?discordId=${VICTIM}`, { key: keyFor(OWNER) }))).status, 401)
  assert.equal((await security.PUT(req("PUT", "/api/account/security", { body: { discordId: VICTIM, twoFactorEnabled: false } }))).status, 401)
  const setup = route("account/security/setup")
  const leaked = await setup.GET(req("GET", `/api/account/security/setup?discordId=${VICTIM}`, { key: keyFor(OWNER) }))
  assert.equal(leaked.status, 401)
  for (const path of ["account/security/verify", "account/security/challenge"]) {
    const res = await route(path).POST(req("POST", `/api/${path}`, { body: { discordId: VICTIM, token: "123456" }, key: keyFor(OWNER) }))
    assert.equal(res.status, 401, path)
  }
  assert.deepEqual(writes, [])
  const own = await security.GET(req("GET", `/api/account/security?discordId=${OWNER}`, { key: keyFor(OWNER) }))
  assert.equal(own.status, 200)
})

test("preferences (address, birth date) only for the account itself", async () => {
  const prefs = route("preferences")
  assert.equal((await prefs.GET(req("GET", `/api/preferences?discordId=${VICTIM}`))).status, 401)
  assert.equal((await prefs.PUT(req("PUT", "/api/preferences", { body: { discordId: VICTIM, fullName: "x" }, key: keyFor(OWNER) }))).status, 401)
  assert.deepEqual(writes, [])
  const own = await prefs.GET(req("GET", `/api/preferences?discordId=${OWNER}`, { key: keyFor(OWNER) }))
  assert.equal((await own.json()).fullName, `name-${OWNER}`)
})

test("raw subscription records and the auto-queue view are staff only", async () => {
  const sub = route("subscriptions/[id]")
  assert.equal((await sub.GET(req("GET", "/api/subscriptions/sub_1"), ctx)).status, 401)
  assert.equal((await sub.PUT(req("PUT", `/api/subscriptions/sub_1?discordId=${OWNER}`, { key: keyFor(OWNER), body: { tier: "enterprise" } }), ctx)).status, 403)
  assert.equal((await sub.DELETE(req("DELETE", `/api/subscriptions/sub_1?discordId=${OWNER}`, { key: keyFor(OWNER) }), ctx)).status, 403)
  assert.deepEqual(writes, [])
  assert.equal((await sub.GET(req("GET", `/api/subscriptions/sub_1?discordId=${ADMIN}`, { key: keyFor(ADMIN) }), ctx)).status, 200)
  const autoQueue = route("admin/auto-queue")
  assert.equal((await autoQueue.GET(req("GET", "/api/admin/auto-queue"))).status, 401)
  assert.equal((await autoQueue.GET(req("GET", "/api/admin/auto-queue", { key: keyFor(OWNER), cookieId: OWNER }))).status, 403)
})

test("blog upload is staff only and never keeps the file name's extension", async () => {
  const upload = route("upload")
  const form = () => {
    const data = new FormData()
    data.set("file", new File(["<script>alert(1)</script>"], "x.html", { type: "image/png" }))
    return data
  }
  assert.equal((await upload.POST(req("POST", "/api/upload", { form: form() }))).status, 401)
  assert.equal((await upload.POST(req("POST", "/api/upload", { form: form(), key: keyFor(OWNER), cookieId: OWNER }))).status, 403)
  const fs = await import("node:fs")
  const source = sourceOf("app/api/upload/route.ts")
  assert.match(source, /PICTURE_TYPES\.get\(detected\.mime\)/)
  assert.doesNotMatch(source, /path\.extname\(file\.name\)/)
})

test("attachment scan needs a session; plugin installs need guild access", async () => {
  const data = new FormData()
  data.set("file", new File(["hi"], "a.txt", { type: "text/plain" }))
  assert.equal((await route("security/scan").POST(req("POST", "/api/security/scan", { form: data }))).status, 401)
  const install = route("plugins/install")
  const body = { pluginId: "p1", guildId: "555555555555555555", action: "uninstall" }
  assert.equal((await install.POST(req("POST", "/api/plugins/install", { body }))).status, 401)
  assert.equal((await install.POST(req("POST", "/api/plugins/install", { body, key: keyFor(OWNER), cookieId: OWNER }))).status, 403)
  const list = route("plugins")
  assert.equal((await list.GET(req("GET", "/api/plugins?guildId=555555555555555555", { key: keyFor(OWNER), cookieId: OWNER }))).status, 403)
})

test("the incident mirror answers the bot key only", async () => {
  const previous = process.env.SERVER_SETTINGS_API_KEY
  process.env.SERVER_SETTINGS_API_KEY = "mirror-test-key"
  try {
    const mirror = route("bot/incident-mirror")
    assert.equal((await mirror.GET(req("GET", "/api/bot/incident-mirror?guildId=1"))).status, 401)
    assert.equal((await mirror.GET(req("GET", "/api/bot/incident-mirror?guildId=1", { key: keyFor(OWNER) }))).status, 401)
  } finally {
    if (previous === undefined) delete process.env.SERVER_SETTINGS_API_KEY
    else process.env.SERVER_SETTINGS_API_KEY = previous
  }
})

test("invoice PDFs only for the paying customer or staff", async () => {
  const invoice = route("billing/invoice")
  assert.equal((await invoice.GET(req("GET", "/api/billing/invoice?subscriptionId=sub_victim"))).status, 401)
  const foreign = await invoice.GET(req("GET", "/api/billing/invoice?subscriptionId=sub_victim", { key: keyFor(OWNER), cookieId: OWNER }))
  assert.equal(foreign.status, 404)
  const viaQuery = await invoice.GET(req("GET", `/api/billing/invoice?subscriptionId=sub_victim&discordId=${VICTIM}`, { key: keyFor(OWNER) }))
  assert.equal(viaQuery.status, 401)
  const staff = await invoice.GET(req("GET", "/api/billing/invoice?subscriptionId=sub_victim", { key: keyFor(ADMIN), cookieId: ADMIN }))
  assert.notEqual(staff.status, 401)
  assert.notEqual(staff.status, 404)
})
