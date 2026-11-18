/**
 * Service keys are compared through matchesSecret (SHA-256 digests,
 * timingSafeEqual over every secret), not with includes() or ===, on every
 * route that takes a bot or ingest key.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { NextRequest } from "next/server"
import type { NextApiRequest, NextApiResponse } from "next"
import * as apiAuth from "@/lib/api-auth"
import { invalidateApiKeyCache } from "@/lib/api-keys"

const KEY = "cp-key-constant-time-test"
const ROUTES = [
  "app/api/bot/automation-actions/route.ts",
  "app/api/bot/scale-contact/route.ts",
  "app/api/bot/success-pod/route.ts",
  "pages/api/server-settings-broadcast.ts",
  "app/api/admin/logs/route.ts",
]

const authExports = apiAuth as unknown as Record<string, unknown>
const original = apiAuth.matchesSecret
let calls = 0
test.beforeEach(() => {
  calls = 0
  authExports.matchesSecret = (token: string, secrets: string[]) => {
    calls += 1
    return original(token, secrets)
  }
  Object.assign(process.env, { CONTROL_PANEL_API_KEY: KEY, SERVER_SETTINGS_API_KEY: KEY, LOG_INGEST_TOKEN: KEY })
  invalidateApiKeyCache()
})
test.afterEach(() => {
  authExports.matchesSecret = original
  delete process.env.CONTROL_PANEL_API_KEY
  delete process.env.SERVER_SETTINGS_API_KEY
  delete process.env.LOG_INGEST_TOKEN
  invalidateApiKeyCache()
})

test("no service key route compares tokens with includes() or ===", () => {
  for (const file of ROUTES) {
    const source = fs.readFileSync(file, "utf8")
    assert.ok(source.includes("matchesSecret("), `${file} does not use matchesSecret`)
    assert.ok(!/secrets\.includes\(token\)|=== `Bearer|=== ingestToken/.test(source), `${file} still compares directly`)
  }
})

const appRequest = (url: string, method: string, token: string) =>
  new NextRequest(
    new Request(url, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: method === "GET" ? undefined : "{}",
    }),
  )

const APP_CASES: Array<[string, "GET" | "POST", string]> = [
  ["@/app/api/bot/automation-actions/route", "POST", "/api/bot/automation-actions"],
  ["@/app/api/bot/scale-contact/route", "GET", "/api/bot/scale-contact"],
  ["@/app/api/bot/scale-contact/route", "POST", "/api/bot/scale-contact"],
  ["@/app/api/bot/success-pod/route", "GET", "/api/bot/success-pod"],
  ["@/app/api/bot/success-pod/route", "POST", "/api/bot/success-pod"],
  ["@/app/api/admin/logs/route", "POST", "/api/admin/logs"],
]

for (const [module, method, path] of APP_CASES) {
  test(`${method} ${path} checks its key with matchesSecret`, async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const handler = require(module)[method]
    const wrong = await handler(appRequest(`https://vectobeat.example${path}`, method, "wrong"))
    assert.equal(wrong.status, 401)
    const right = await handler(appRequest(`https://vectobeat.example${path}`, method, KEY))
    assert.notEqual(right.status, 401)
    assert.ok(calls >= 2, "matchesSecret was not used")
  })
}

test("server-settings-broadcast checks its key with matchesSecret", async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const handler = require("@/pages/api/server-settings-broadcast").default
  const call = async (authorization: string) => {
    let statusCode = 0
    const res = {
      setHeader: () => res,
      status: (code: number) => {
        statusCode = code
        return res
      },
      json: () => res,
    } as unknown as NextApiResponse
    await handler({ method: "POST", headers: { authorization }, body: {} } as unknown as NextApiRequest, res)
    return statusCode
  }
  assert.equal(await call("Bearer wrong"), 401)
  assert.equal(await call(`Bearer ${KEY}`), 400)
  assert.ok(calls >= 2, "matchesSecret was not used")
})
