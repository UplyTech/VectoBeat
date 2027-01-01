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
 * 3. Guild routes (every app/api route that reads a guildId and has any
 *    auth check, found automatically) refuse the attacker's own key for a
 *    guild they do not hold.
 * 4. pages/api handlers refuse the attacker's user key.
 * 5. Every exported handler (GET, HEAD, OPTIONS, POST, PUT, PATCH, DELETE) of
 *    every app/api route file (route.ts/tsx/js/mjs) reaches an auth check, unless its file is listed in PUBLIC_ROUTES
 *    or the handler in PUBLIC_HANDLERS, each with the reason it is public.
 *    The check is per handler: an unchecked DELETE next to a checked GET in
 *    the same file is reported.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { exportedHandlers, handlerReachesCheck } from "./route-handler-auth"
import {
  ROUTES, PUBLIC_GETS, state, load, METHODS, PUBLIC_WRITES, build, VICTIM, ctx, withoutTimestamps,
  REFUSED, ALL_ROUTES, PUBLIC_ROUTES, PUBLIC_HANDLERS, AUTH_CHECK, GUILD_ROUTES, GUILD_ROUTE_EXCEPTIONS,
  ATTACKER, PAGES_ROUTES, AUTH_CHECK_TEXT, source, PUBLIC_PAGES,
} from "./support/user-key-foreign-id-user-routes"

test("route discovery finds the verifyRequestForUser routes", () => {
  assert.ok(ROUTES.length >= 50, `found only ${ROUTES.length} routes`)
  for (const file of PUBLIC_GETS) assert.ok(ROUTES.includes(file), `${file} no longer uses verifyRequestForUser`)
})

for (const file of ROUTES) {
  test(`${file}: the attacker's user key does not act for a foreign discordId`, async () => {
    state.victimIsAdmin = true
    const mod = load(file)
    for (const method of METHODS) {
      if (typeof mod[method] !== "function") continue
      if (method !== "GET" && file in PUBLIC_WRITES) continue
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

test("every app/api handler checks its caller or is listed as public with a reason", () => {
  const unlisted: string[] = []
  for (const file of ALL_ROUTES) {
    if (file in PUBLIC_ROUTES) continue
    for (const method of exportedHandlers(file)) {
      if (`${file} ${method}` in PUBLIC_HANDLERS) continue
      if (!handlerReachesCheck(file, method, AUTH_CHECK)) unlisted.push(`${file} ${method}`)
    }
  }
  assert.deepEqual(unlisted, [], "handlers without any auth check; add a check or list them in PUBLIC_HANDLERS with a reason")
  for (const [file, reason] of Object.entries(PUBLIC_ROUTES)) {
    assert.ok(ALL_ROUTES.includes(file), `${file} is listed as public but does not exist`)
    assert.ok(reason.length > 10, `${file} needs a reason`)
  }
  for (const [entry, reason] of Object.entries(PUBLIC_HANDLERS)) {
    const [file, method] = entry.split(" ")
    assert.ok(exportedHandlers(file).includes(method), `${entry} is listed as public but does not exist`)
    assert.ok(!handlerReachesCheck(file, method, AUTH_CHECK), `${entry} is listed as public but has a check; remove it from the list`)
    assert.ok(reason.length > 10, `${entry} needs a reason`)
  }
})

test("the per-handler inventory flags an unchecked handler next to a checked one", () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), "tests", ".inventory-"))
  try {
    const file = path.join(dir, "route.ts")
    fs.writeFileSync(
      file,
      [
        'import { requireUser } from "@/lib/route-guards"',
        "const guarded = async (request: Request) => requireUser(request as never)",
        "export async function GET(request: Request) { const g = await guarded(request); if (!g.ok) return g.response; return new Response() }",
        "export async function DELETE() { return new Response() }",
        "export const { PUT } = { PUT: async () => new Response() }",
      ].join("\n"),
    )
    assert.deepEqual(exportedHandlers(file), ["GET", "PUT", "DELETE"])
    assert.equal(handlerReachesCheck(file, "GET", AUTH_CHECK), true)
    assert.equal(handlerReachesCheck(file, "DELETE", AUTH_CHECK), false)
    assert.equal(handlerReachesCheck(file, "PUT", AUTH_CHECK), false)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("guild route discovery finds the guild routes", () => {
  assert.ok(GUILD_ROUTES.length >= 30, `found only ${GUILD_ROUTES.length} guild routes`)
  for (const file of [
    "app/api/success-pod/route.ts",
    "app/api/concierge/route.ts",
    "app/api/plugins/install/route.ts",
    "app/api/control-panel/server-settings/route.ts",
    "app/api/admin/subscriptions/route.ts",
  ]) {
    assert.ok(GUILD_ROUTES.includes(file), `${file} not discovered`)
  }
})

for (const file of GUILD_ROUTES) {
  if (file in GUILD_ROUTE_EXCEPTIONS) continue
  test(`${file}: the attacker's own key is refused for a foreign guild`, async () => {
    state.victimIsAdmin = false
    const mod = load(file)
    for (const method of METHODS) {
      if (typeof mod[method] !== "function") continue
      const res = await mod[method](build(file, method, ATTACKER, true), ctx())
      assert.ok(REFUSED.includes(res.status), `${method} expected a refusal, got ${res.status}`)
    }
  })
}

test("pages/api discovery covers every handler", () => {
  for (const file of PAGES_ROUTES) {
    const checked = AUTH_CHECK_TEXT.test(source(file))
    assert.ok(checked || file in PUBLIC_PAGES, `${file} has no auth check and is not listed in PUBLIC_PAGES`)
  }
})
