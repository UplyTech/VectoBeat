/**
 * The same rule as user-key-foreign-id.test.ts, for every route that checks a
 * user with verifyRequestForUser (discovered from app/api, so new routes are
 * covered automatically):
 *
 * 1. The attacker's own valid user key with a victim's discordId (query, body
 *    and cookie) is refused. The victim is made an admin, so a route that
 *    trusted the discordId would hand out admin access.
 * 2. Public GETs that only personalise for a verified user answer exactly as
 *    for an anonymous request.
 * 3. Guild routes refuse the attacker's own key for a guild they do not hold.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { NextRequest } from "next/server"
import * as db from "@/lib/db"

const ATTACKER = "111111111111111111"
const VICTIM = "999999999999999999"
const FOREIGN_GUILD = "333333333333333333"
const ATTACKER_KEY = `vbk_${ATTACKER}_signature`
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const
const REFUSED = [400, 401, 403, 404, 405]

// Public reads: personalised only for a verified caller, otherwise the same
// for everyone.
const PUBLIC_GETS = new Set([
  "app/api/blog/route.ts",
  "app/api/blog/[id]/comments/route.ts",
  "app/api/blog/[id]/reactions/route.ts",
  "app/api/forum/threads/route.ts",
  "app/api/metrics/route.ts",
  "app/api/bot/metrics/route.ts",
  "app/api/verify-session/route.ts",
])

// Routes that act on a guildId taken from the request.
const GUILD_ROUTES: Array<[string, (typeof METHODS)[number]]> = [
  ["app/api/success-pod/route.ts", "GET"],
  ["app/api/success-pod/route.ts", "POST"],
  ["app/api/scale/contact/route.ts", "GET"],
  ["app/api/concierge/route.ts", "GET"],
  ["app/api/concierge/route.ts", "POST"],
  ["app/api/dashboard/analytics/route.ts", "GET"],
  ["app/api/analytics/export/route.ts", "GET"],
  ["app/api/control-panel/automation-actions/route.ts", "GET"],
]

const ROOT = path.join(process.cwd(), "app", "api")
const ROUTES = (fs.readdirSync(ROOT, { recursive: true }) as string[])
  .map((file) => "app/api/" + file.split(path.sep).join("/"))
  .filter((file) => file.endsWith("/route.ts") && fs.readFileSync(file, "utf8").includes("verifyRequestForUser"))
  .sort()

type Patchable = Record<string, unknown>
const dbExports = db as unknown as Patchable
// eslint-disable-next-line @typescript-eslint/no-require-imports
const nextHeaders = require("next/headers") as Patchable
let cookieJar: Record<string, string> = {}
let victimIsAdmin = true

// Patched once, before any route module loads: handler factories capture
// their db functions at load time. This file runs in its own process.
dbExports.verifyUserApiKey = (key: string, id: string) => key === ATTACKER_KEY && id === ATTACKER
dbExports.getUserRole = async (id: string) => (victimIsAdmin && id === VICTIM ? "admin" : "member")
// Every guild has the top plan, so only the access check can refuse.
dbExports.getGuildSubscriptionTier = async () => "enterprise"
// Route handlers run outside a Next request scope here.
nextHeaders.cookies = async () => ({
  get: (name: string) => (name in cookieJar ? { name, value: cookieJar[name] } : undefined),
  getAll: () => Object.entries(cookieJar).map(([name, value]) => ({ name, value })),
  has: (name: string) => name in cookieJar,
})

const load = (file: string) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("@/" + file.replace(/\.ts$/, "")) as Record<string, (req: NextRequest, ctx: unknown) => Promise<Response>>
}

const build = (file: string, method: string, discordId: string | null, withKey: boolean) => {
  cookieJar = discordId ? { discord_user_id: discordId, discord_id: discordId, discordId } : {}
  const query = discordId ? `?discordId=${discordId}&userId=${discordId}&guildId=${FOREIGN_GUILD}` : ""
  const multipart = file.includes("support-tickets/[id]")
  let body: BodyInit | undefined
  if (method !== "GET") {
    if (multipart) {
      const form = new FormData()
      form.set("message", "x")
      form.set("status", "accepted")
      body = form
    } else {
      body = JSON.stringify({
        discordId,
        userId: discordId,
        guildId: FOREIGN_GUILD,
        summary: "x",
        message: "x",
        name: "x",
      })
    }
  }
  const headers: Record<string, string> = { host: "vectobeat.example" }
  if (!multipart) headers["content-type"] = "application/json"
  if (withKey) headers.authorization = `Bearer ${ATTACKER_KEY}`
  if (discordId) headers.cookie = `discord_user_id=${discordId}`
  return new NextRequest(new Request(`https://vectobeat.example/api/x${query}`, { method, headers, body }))
}

// Drop generation timestamps so two reads of the same public data compare equal.
const withoutTimestamps = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(withoutTimestamps)
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key !== "updatedAt" && key !== "generatedAt")
        .map(([key, entry]) => [key, withoutTimestamps(entry)]),
    )
  }
  return value
}

const ctx = () => ({ params: Promise.resolve({ id: "x" }) })

test("route discovery finds the verifyRequestForUser routes", () => {
  assert.ok(ROUTES.length >= 50, `found only ${ROUTES.length} routes`)
  for (const file of PUBLIC_GETS) assert.ok(ROUTES.includes(file), `${file} no longer uses verifyRequestForUser`)
})

for (const file of ROUTES) {
  test(`${file}: the attacker's user key does not act for a foreign discordId`, async () => {
    victimIsAdmin = true
    const mod = load(file)
    for (const method of METHODS) {
      if (typeof mod[method] !== "function") continue
      const res = await mod[method](build(file, method, VICTIM, true), ctx())
      if (method === "GET" && PUBLIC_GETS.has(file)) {
        const anonymous = await mod[method](build(file, method, null, false), ctx())
        assert.equal(res.status, anonymous.status, `${method} differs from an anonymous request`)
        assert.deepEqual(withoutTimestamps(await res.json()), withoutTimestamps(await anonymous.json()), `${method} personalised for a foreign id`)
        continue
      }
      assert.ok(REFUSED.includes(res.status), `${method} expected a refusal, got ${res.status}`)
    }
  })
}

for (const [file, method] of GUILD_ROUTES) {
  test(`${method} ${file}: the attacker's own key is refused for a foreign guild`, async () => {
    victimIsAdmin = false
    const res = await load(file)[method](build(file, method, ATTACKER, true), ctx())
    assert.ok([403, 404].includes(res.status), `expected 403/404, got ${res.status}`)
  })
}
