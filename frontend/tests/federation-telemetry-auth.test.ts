/**
 * Federation and telemetry ingest compare their keys with matchesSecret and
 * fail closed: with no key configured, "Bearer undefined" or any other value
 * is refused.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { NextRequest } from "next/server"
import { invalidateApiKeyCache } from "@/lib/api-keys"
import { bearerTokenFrom } from "@/lib/api-auth"

const ENV_KEYS = ["CONTROL_PANEL_API_KEY", "TELEMETRY_INGEST_TOKEN", "SERVER_SETTINGS_API_KEY"]
const env = process.env as Record<string, string | undefined>
const withEnv = async (values: Record<string, string>, run: () => Promise<void>) => {
  const previous = Object.fromEntries(ENV_KEYS.map((name) => [name, env[name]]))
  for (const name of ENV_KEYS) delete env[name]
  Object.assign(env, values)
  invalidateApiKeyCache()
  try {
    await run()
  } finally {
    for (const name of ENV_KEYS) {
      if (previous[name] === undefined) delete env[name]
      else env[name] = previous[name]
    }
    invalidateApiKeyCache()
  }
}

const FEDERATION: Array<[string, "GET" | "POST"]> = [
  ["@/app/api/bot/federation/broadcast/route", "POST"],
  ["@/app/api/bot/federation/heartbeat/route", "POST"],
  ["@/app/api/bot/federation/inbox/route", "GET"],
]

const request = (method: string, headers: Record<string, string>) =>
  new NextRequest(
    new Request("https://vectobeat.example/api/x", {
      method,
      headers: { "content-type": "application/json", ...headers },
      body: method === "GET" ? undefined : "{}",
    }),
  )

test("bearerTokenFrom reads only a Bearer header", () => {
  assert.equal(bearerTokenFrom("Bearer abc"), "abc")
  assert.equal(bearerTokenFrom("bearer  abc "), "abc")
  assert.equal(bearerTokenFrom("Basic abc"), "")
  assert.equal(bearerTokenFrom(null), "")
})

for (const [module, method] of FEDERATION) {
  test(`${module}: without a configured key nothing gets in`, async () => {
    await withEnv({}, async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const handler = require(module)[method]
      assert.equal((await handler(request(method, { authorization: "Bearer undefined" }))).status, 401)
      assert.equal((await handler(request(method, {}))).status, 401)
    })
  })

  // inbox has no input to refuse, so a passing key would reach its own
  // PrismaClient; broadcast and heartbeat stop at the empty body.
  if (method === "GET") continue
  test(`${module}: only the control panel key gets in`, async () => {
    await withEnv({ CONTROL_PANEL_API_KEY: "cp-federation-test" }, async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const handler = require(module)[method]
      assert.equal((await handler(request(method, { authorization: "Bearer wrong" }))).status, 401)
      // Past the check: the empty body is refused (400), or 503 without a database.
      const passed = (await handler(request(method, { authorization: "Bearer cp-federation-test" }))).status
      assert.ok([400, 503].includes(passed), `expected 400 or 503, got ${passed}`)
    })
  })
}

test("telemetry ingest fails closed and compares in constant time", async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { POST } = require("@/app/api/telemetry/ingest/route")
  await withEnv({}, async () => {
    assert.equal((await POST(request("POST", { authorization: "Bearer " }))).status, 401)
    assert.equal((await POST(request("POST", { authorization: "Bearer undefined" }))).status, 401)
  })
  await withEnv({ TELEMETRY_INGEST_TOKEN: "telemetry-test" }, async () => {
    assert.equal((await POST(request("POST", { authorization: "Bearer wrong" }))).status, 401)
    assert.notEqual((await POST(request("POST", { authorization: "Bearer telemetry-test" }))).status, 401)
    assert.notEqual((await POST(request("POST", { "x-telemetry-token": "telemetry-test" }))).status, 401)
  })
})

test("no route compares an environment key with === or !==", () => {
  const offenders: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = `${dir}/${entry.name}`
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|tsx|mjs)$/.test(entry.name)) {
        const source = fs.readFileSync(full, "utf8")
        if (/[!=]==\s*`Bearer \$\{process\.env\.|process\.env\.\w*(KEY|TOKEN|SECRET)\w*\s*[!=]==|[!=]==\s*process\.env\.\w*(KEY|TOKEN|SECRET)/.test(source)) {
          offenders.push(full)
        }
      }
    }
  }
  for (const dir of ["app", "lib", "pages"]) if (fs.existsSync(dir)) walk(dir)
  assert.deepEqual(offenders, [])
})
