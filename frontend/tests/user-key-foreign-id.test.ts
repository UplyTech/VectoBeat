/**
 * A personal user API key must never let its owner act for someone else.
 * For every route behind authorizeRequest: the attacker's own valid user key,
 * a victim's discordId (or a guild the attacker has no access to) in the
 * request, and the route must refuse. Routes with a user path answer 401 for a
 * foreign discordId (the key does not belong to it) and 403/404 for a foreign
 * guild; service-only routes answer 401.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import * as db from "@/lib/db"
import { authorizeRequest } from "@/lib/api-auth"

const ATTACKER = "111111111111111111"
const VICTIM = "999999999999999999"
const ATTACKER_KEY = `vbk_${ATTACKER}_signature`

Object.assign(process.env, { CONTROL_PANEL_API_KEY: "cp-key-test", SERVER_SETTINGS_API_KEY: "settings-key-test" })

// User keys are derived from a per-process secret; stand in for a valid key of
// the attacker. The same verifier serves authorizeRequest and verifyRequestForUser.
const dbExports = db as unknown as { verifyUserApiKey: (key: string, discordId: string) => boolean }
const originalVerify = dbExports.verifyUserApiKey
test.beforeEach(() => {
  dbExports.verifyUserApiKey = (key, discordId) => key === ATTACKER_KEY && discordId === ATTACKER
})
test.afterEach(() => {
  dbExports.verifyUserApiKey = originalVerify
})

type Case = {
  name: string
  module: string
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  path: string
  body?: Record<string, unknown>
}

const v = VICTIM
const CASES: Case[] = [
  { name: "POST /api/bot-defaults-broadcast (victim in body)", module: "@/app/api/bot-defaults-broadcast/route", method: "POST", path: `/api/bot-defaults-broadcast?discordId=${ATTACKER}`, body: { discordId: v, settings: { volume: 1 } } },
  { name: "GET /api/account/bot-settings", module: "@/app/api/account/bot-settings/route", method: "GET", path: `/api/account/bot-settings?discordId=${v}` },
  { name: "PUT /api/account/bot-settings", module: "@/app/api/account/bot-settings/route", method: "PUT", path: `/api/account/bot-settings?discordId=${ATTACKER}`, body: { discordId: v, settings: {} } },
  { name: "GET /api/control-panel/server-settings (foreign user)", module: "@/app/api/control-panel/server-settings/route", method: "GET", path: `/api/control-panel/server-settings?guildId=g-victim&discordId=${v}` },
  { name: "GET /api/control-panel/server-settings (foreign guild)", module: "@/app/api/control-panel/server-settings/route", method: "GET", path: `/api/control-panel/server-settings?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "PUT /api/control-panel/server-settings (foreign guild)", module: "@/app/api/control-panel/server-settings/route", method: "PUT", path: `/api/control-panel/server-settings?discordId=${ATTACKER}`, body: { guildId: "g-victim", discordId: ATTACKER, settings: {} } },
  { name: "GET /api/control-panel/api-tokens (foreign guild)", module: "@/app/api/control-panel/api-tokens/route", method: "GET", path: `/api/control-panel/api-tokens?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "POST /api/control-panel/api-tokens (foreign guild)", module: "@/app/api/control-panel/api-tokens/route", method: "POST", path: `/api/control-panel/api-tokens?guildId=g-victim&discordId=${ATTACKER}`, body: { guildId: "g-victim", discordId: ATTACKER, label: "x" } },
  { name: "PATCH /api/control-panel/api-tokens (foreign guild)", module: "@/app/api/control-panel/api-tokens/route", method: "PATCH", path: `/api/control-panel/api-tokens?guildId=g-victim&discordId=${ATTACKER}`, body: { guildId: "g-victim", discordId: ATTACKER, tokenId: "t" } },
  { name: "DELETE /api/control-panel/api-tokens (foreign guild)", module: "@/app/api/control-panel/api-tokens/route", method: "DELETE", path: `/api/control-panel/api-tokens?guildId=g-victim&discordId=${ATTACKER}&tokenId=t`, body: { guildId: "g-victim", discordId: ATTACKER, tokenId: "t" } },
  { name: "GET /api/control-panel/api-tokens/audit (foreign guild)", module: "@/app/api/control-panel/api-tokens/audit/route", method: "GET", path: `/api/control-panel/api-tokens/audit?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "GET /api/dashboard/analytics (foreign guild)", module: "@/app/api/dashboard/analytics/route", method: "GET", path: `/api/dashboard/analytics?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "GET /api/bot/server-settings", module: "@/app/api/bot/server-settings/route", method: "GET", path: `/api/bot/server-settings?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "POST /api/bot/server-settings", module: "@/app/api/bot/server-settings/route", method: "POST", path: `/api/bot/server-settings?discordId=${ATTACKER}`, body: { guildId: "g-victim", settings: {} } },
  { name: "GET /api/bot/plugins", module: "@/app/api/bot/plugins/route", method: "GET", path: `/api/bot/plugins?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "GET /api/bot/concierge", module: "@/app/api/bot/concierge/route", method: "GET", path: `/api/bot/concierge?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "POST /api/bot/concierge", module: "@/app/api/bot/concierge/route", method: "POST", path: `/api/bot/concierge?discordId=${ATTACKER}`, body: { guildId: "g-victim", discordId: ATTACKER, summary: "x" } },
  { name: "GET /api/queue-sync", module: "@/app/api/queue-sync/route", method: "GET", path: `/api/queue-sync?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "POST /api/queue-sync", module: "@/app/api/queue-sync/route", method: "POST", path: `/api/queue-sync?discordId=${ATTACKER}`, body: { guildId: "g-victim" } },
  { name: "POST /api/bot/metrics", module: "@/app/api/bot/metrics/route", method: "POST", path: `/api/bot/metrics?discordId=${ATTACKER}`, body: {} },
  { name: "POST /api/bot/events", module: "@/app/api/bot/events/route", method: "POST", path: `/api/bot/events?discordId=${ATTACKER}`, body: {} },
  { name: "POST /api/bot/usage", module: "@/app/api/bot/usage/route", method: "POST", path: `/api/bot/usage?discordId=${ATTACKER}`, body: {} },
  { name: "GET /api/analytics/ingest", module: "@/app/api/analytics/ingest/route", method: "GET", path: `/api/analytics/ingest?guildId=g-victim&discordId=${ATTACKER}` },
  { name: "POST /api/analytics/ingest", module: "@/app/api/analytics/ingest/route", method: "POST", path: `/api/analytics/ingest?discordId=${ATTACKER}`, body: {} },
  { name: "POST /api/telemetry/entitlements", module: "@/app/api/telemetry/entitlements/route", method: "POST", path: `/api/telemetry/entitlements?discordId=${ATTACKER}`, body: {} },
  { name: "GET /api/bot/recommendations", module: "@/app/api/bot/recommendations/route", method: "GET", path: `/api/bot/recommendations?discordId=${ATTACKER}&seedTrackId=t` },
]

const build = (c: Case) =>
  new NextRequest(
    new Request(`https://vectobeat.example${c.path}`, {
      method: c.method,
      headers: {
        host: "vectobeat.example",
        "content-type": "application/json",
        authorization: `Bearer ${ATTACKER_KEY}`,
        "x-discord-id": ATTACKER,
      },
      body: c.method === "GET" ? undefined : JSON.stringify(c.body ?? {}),
    }),
  )

for (const c of CASES) {
  test(`${c.name}: the attacker's user key does not act for a foreign id`, async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(c.module)
    const res: Response = await mod[c.method](build(c))
    assert.ok([401, 403, 404].includes(res.status), `expected a refusal, got ${res.status}`)
  })
}

test("bot-defaults-broadcast reads its key from the Authorization header only", async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { POST } = require("@/app/api/bot-defaults-broadcast/route")
  const viaQuery = new NextRequest(
    new Request("https://vectobeat.example/api/bot-defaults-broadcast?token=settings-key-test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }),
  )
  assert.equal((await POST(viaQuery)).status, 401)
  const viaExtraHeader = new NextRequest(
    new Request("https://vectobeat.example/api/bot-defaults-broadcast", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "settings-key-test" },
      body: "{}",
    }),
  )
  assert.equal((await POST(viaExtraHeader)).status, 401)
})

test("authorizeRequest compares in constant time and still matches exactly", () => {
  const req = (token: string) =>
    new NextRequest(new Request("https://vectobeat.example/api/x", { headers: { authorization: `Bearer ${token}` } }))
  assert.equal(authorizeRequest(req("abc"), ["xyz", "abc"]), true)
  assert.equal(authorizeRequest(req("abcd"), ["abc"]), false)
  assert.equal(authorizeRequest(req("ab"), ["abc"]), false)
})
