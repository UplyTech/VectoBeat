/**
 * Every route guarded by authorizeRequest: without a key it answers 401, with
 * the key the bot (or the configured internal caller) sends it gets past the
 * check. The production switch that used to open all of them is gone.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import { authBypassEnabled } from "@/lib/auth"

const KEYS = {
  CONTROL_PANEL_API_KEY: "cp-key-test",
  STATUS_API_KEY: "status-key-test",
  STATUS_API_PUSH_SECRET: "push-key-test",
  STATUS_API_EVENT_SECRET: "event-key-test",
  STATUS_API_USAGE_SECRET: "usage-key-test",
  QUEUE_SYNC_API_KEY: "queue-key-test",
  ANALYTICS_API_KEY: "analytics-key-test",
  ENTITLEMENT_AUDIT_SECRET: "audit-key-test",
}
Object.assign(process.env, KEYS)

const env = process.env as Record<string, string | undefined>

const withEnv = async (overrides: Record<string, string | undefined>, run: () => Promise<void> | void) => {
  const previous: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(overrides)) {
    previous[key] = env[key]
    if (value === undefined) delete env[key]
    else env[key] = value
  }
  try {
    await run()
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete env[key]
      else env[key] = value
    }
  }
}

type RouteCase = {
  name: string
  module: string
  method: "GET" | "POST" | "PUT"
  path: string
  key: string
  body?: unknown
}

// One entry per route and method; `key` is the secret its real caller sends.
const ROUTES: RouteCase[] = [
  { name: "POST /api/bot/metrics", module: "@/app/api/bot/metrics/route", method: "POST", path: "/api/bot/metrics", key: KEYS.STATUS_API_PUSH_SECRET, body: { guildCount: 1 } },
  { name: "POST /api/bot/events", module: "@/app/api/bot/events/route", method: "POST", path: "/api/bot/events", key: KEYS.STATUS_API_EVENT_SECRET, body: { type: "test" } },
  { name: "POST /api/bot/usage", module: "@/app/api/bot/usage/route", method: "POST", path: "/api/bot/usage", key: KEYS.STATUS_API_USAGE_SECRET, body: {} },
  { name: "GET /api/bot/plugins", module: "@/app/api/bot/plugins/route", method: "GET", path: "/api/bot/plugins?guildId=g1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "GET /api/bot/server-settings", module: "@/app/api/bot/server-settings/route", method: "GET", path: "/api/bot/server-settings?guildId=g1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "POST /api/bot/server-settings", module: "@/app/api/bot/server-settings/route", method: "POST", path: "/api/bot/server-settings", key: KEYS.CONTROL_PANEL_API_KEY, body: {} },
  { name: "GET /api/bot/concierge", module: "@/app/api/bot/concierge/route", method: "GET", path: "/api/bot/concierge?guildId=g1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "POST /api/bot/concierge", module: "@/app/api/bot/concierge/route", method: "POST", path: "/api/bot/concierge", key: KEYS.CONTROL_PANEL_API_KEY, body: {} },
  { name: "GET /api/bot/recommendations", module: "@/app/api/bot/recommendations/route", method: "GET", path: "/api/bot/recommendations", key: KEYS.STATUS_API_KEY },
  { name: "POST /api/queue-sync", module: "@/app/api/queue-sync/route", method: "POST", path: "/api/queue-sync", key: KEYS.QUEUE_SYNC_API_KEY, body: {} },
  { name: "POST /api/analytics/ingest", module: "@/app/api/analytics/ingest/route", method: "POST", path: "/api/analytics/ingest", key: KEYS.ANALYTICS_API_KEY, body: null },
  { name: "GET /api/analytics/ingest", module: "@/app/api/analytics/ingest/route", method: "GET", path: "/api/analytics/ingest", key: KEYS.ANALYTICS_API_KEY },
  { name: "POST /api/telemetry/entitlements", module: "@/app/api/telemetry/entitlements/route", method: "POST", path: "/api/telemetry/entitlements", key: KEYS.ENTITLEMENT_AUDIT_SECRET, body: {} },
  { name: "GET /api/account/bot-settings", module: "@/app/api/account/bot-settings/route", method: "GET", path: "/api/account/bot-settings?discordId=u1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "PUT /api/account/bot-settings", module: "@/app/api/account/bot-settings/route", method: "PUT", path: "/api/account/bot-settings", key: KEYS.CONTROL_PANEL_API_KEY, body: { discordId: "u1" } },
  { name: "GET /api/control-panel/server-settings", module: "@/app/api/control-panel/server-settings/route", method: "GET", path: "/api/control-panel/server-settings?guildId=g1&discordId=u1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "GET /api/control-panel/api-tokens", module: "@/app/api/control-panel/api-tokens/route", method: "GET", path: "/api/control-panel/api-tokens?guildId=g1&discordId=u1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "GET /api/control-panel/api-tokens/audit", module: "@/app/api/control-panel/api-tokens/audit/route", method: "GET", path: "/api/control-panel/api-tokens/audit?guildId=g1&discordId=u1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "GET /api/dashboard/analytics", module: "@/app/api/dashboard/analytics/route", method: "GET", path: "/api/dashboard/analytics?guildId=g1&discordId=u1", key: KEYS.CONTROL_PANEL_API_KEY },
  // Bot services built on ControlPanelAPIConfig sign with CONTROL_PANEL_API_KEY.
  { name: "POST /api/bot/automation-actions", module: "@/app/api/bot/automation-actions/route", method: "POST", path: "/api/bot/automation-actions", key: KEYS.CONTROL_PANEL_API_KEY, body: {} },
  { name: "GET /api/bot/scale-contact", module: "@/app/api/bot/scale-contact/route", method: "GET", path: "/api/bot/scale-contact?guildId=g1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "POST /api/bot/scale-contact", module: "@/app/api/bot/scale-contact/route", method: "POST", path: "/api/bot/scale-contact", key: KEYS.CONTROL_PANEL_API_KEY, body: {} },
  { name: "GET /api/bot/success-pod", module: "@/app/api/bot/success-pod/route", method: "GET", path: "/api/bot/success-pod?guildId=g1", key: KEYS.CONTROL_PANEL_API_KEY },
  { name: "POST /api/bot/success-pod", module: "@/app/api/bot/success-pod/route", method: "POST", path: "/api/bot/success-pod", key: KEYS.CONTROL_PANEL_API_KEY, body: {} },
]

// A public host, so the development-only localhost shortcut never applies.
const buildRequest = (route: RouteCase, token?: string) =>
  new NextRequest(
    new Request(`https://vectobeat.example${route.path}`, {
      method: route.method,
      headers: {
        host: "vectobeat.example",
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: route.method === "GET" ? undefined : JSON.stringify(route.body ?? {}),
    }),
  )

const call = async (route: RouteCase, token?: string) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require(route.module)
  const handler = mod[route.method]
  assert.equal(typeof handler, "function", `${route.name} has no ${route.method} handler`)
  const res: Response = await handler(buildRequest(route, token))
  return res.status
}

const callWithBody = async (route: RouteCase, token: string) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require(route.module)
  const res: Response = await mod[route.method](buildRequest(route, token))
  const body = await res.clone().json().catch(() => null)
  return { status: res.status, error: typeof body?.error === "string" ? body.error.toLowerCase() : null }
}

for (const route of ROUTES) {
  test(`${route.name}: 401 without a key in production, past the check with the caller's key`, async () => {
    await withEnv({ NODE_ENV: "production", SKIP_API_AUTH: "1", DISABLE_API_AUTH: "1", ALLOW_UNAUTHENTICATED: "1" }, async () => {
      assert.equal(await call(route), 401, "anonymous request must be rejected")
      assert.equal(await call(route, "wrong-key"), 401, "a wrong key must be rejected")
      // Past the check the handler may still answer 400/403/404/500 for the dummy
      // payload or the missing test database; only an auth rejection counts here.
      const { status, error } = await callWithBody(route, route.key)
      assert.notEqual(status, 401, `the caller's key must pass (got ${status})`)
      assert.notEqual(error, "unauthorized", `the caller's key must pass (got ${status} ${error})`)
    })
  })
}

test("authorizeRequest rejects when no key is configured", () => {
  const request = new NextRequest(new Request("https://vectobeat.example/api/x"))
  assert.equal(authorizeRequest(request, []), false)
})

test("localhost Host and X-Forwarded-For are ignored in production", async () => {
  const request = new NextRequest(
    new Request("http://localhost/api/x", { headers: { host: "localhost:3050", "x-forwarded-for": "127.0.0.1" } }),
  )
  await withEnv({ NODE_ENV: "production" }, () => {
    assert.equal(authorizeRequest(request, ["secret"], { allowLocalhost: true }), false)
  })
  await withEnv({ NODE_ENV: "development" }, () => {
    assert.equal(authorizeRequest(request, ["secret"], { allowLocalhost: true }), true)
  })
})

test("bypass switches only work outside production", async () => {
  await withEnv({ NODE_ENV: "production", SKIP_API_AUTH: "1" }, () => {
    assert.equal(authBypassEnabled(), false)
  })
  await withEnv({ NODE_ENV: "development", SKIP_API_AUTH: "1" }, () => {
    assert.equal(authBypassEnabled(), true)
  })
})
