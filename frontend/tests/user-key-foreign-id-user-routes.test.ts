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
import { NextRequest } from "next/server"
import * as db from "@/lib/db"
import { exportedHandlers, handlerReachesCheck, ROUTE_FILE, type GuardSpec } from "./route-handler-auth"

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
  "app/api/reviews/route.ts",
  "app/api/translate/route.ts",
])

// Public writes that only use a verified caller's data; a foreign discordId
// gets the anonymous flow. Covered by the named test file.
const PUBLIC_WRITES: Record<string, string> = {
  "app/api/donate/route.ts": "public donation checkout; saved address only for the verified owner (stripe-routes-auth.test.ts)",
  "app/api/auth/sso/route.ts": "not built yet: answers 501 without reading the request",
}

// Anything that checks a caller: user session/key, guild access, service
// key, staff role, Stripe or Discord signature.
// Text pattern to discover routes that have some auth check (guild routes).
const AUTH_CHECK_TEXT =
  /verifyRequestForUser|verifyControlPanelGuildAccess|authorizeRequest|matchesSecret|requireUser\(|requireStaff\(|requireTeam\(|webhooks\.constructEvent/

// The guards the per-handler inventory accepts (R7b-3): only these exports
// of these modules count, imported under any alias.
const AUTH_CHECK: GuardSpec[] = [
  { module: "@/lib/auth", name: "verifyRequestForUser" },
  { module: "@/lib/route-guards", name: "requireUser" },
  { module: "@/lib/route-guards", name: "requireStaff" },
  { module: "@/lib/route-guards", name: "requireTeam" },
  { module: "@/lib/control-panel-auth", name: "verifyControlPanelGuildAccess" },
  { module: "@/lib/api-auth", name: "authorizeRequest" },
  { module: "@/lib/api-auth", name: "matchesSecret" },
  { module: "@/lib/stripe", name: "stripe.webhooks.constructEvent", throws: true },
  // Exception: Discord signs interactions with Ed25519; the route checks them with crypto.verify.
  { module: "crypto", name: "verify", onlyIn: ["app/api/discord/interactions/route.ts"] },
]

// app/api routes without any of those checks, each with the reason it is
// public. A new route without a check fails the inventory test below.
const PUBLIC_ROUTES: Record<string, string> = {
  "app/api/auth/discord/login/route.ts": "starts the Discord OAuth login",
  "app/api/auth/discord/callback/route.ts": "OAuth callback, verified by Discord's code exchange and state",
  "app/api/auth/discord/logout/route.ts": "ends the caller's own session (cookie)",
  "app/api/logout/route.ts": "ends the caller's own session (cookie)",
  "app/api/blog/[id]/view/route.ts": "anonymous view counter for public blog posts",
  "app/api/blog/latest/route.ts": "public: address and title of the newest published article",
  "app/api/commands/route.ts": "public bot command list",
  "app/api/contact/route.ts": "public contact form",
  "app/api/contract-cancellation/route.ts": "§ 312k BGB cancellation button must work without sign-in; writes only the caller's declaration, reads no account data, 5 per IP in 10 minutes",
  "app/api/contract-cancellation/confirm/route.ts": "own check: one-time token from the cancellation mail (SHA-256 stored, 7 days, used once); same-origin JSON POST only",
  "app/api/discord/widget/route.ts": "public online/member counts of the community Discord, fetched server-side so browsers do not contact Discord",
  "app/api/newsletter/subscribe/route.ts": "public newsletter sign-up; only sends the double opt-in mail",
  "app/api/newsletter/confirm/route.ts": "own check: confirmation token from the double opt-in mail (SHA-256 stored, 30-day limit)",
  "app/api/newsletter/unsubscribe/route.ts": "own check: personal unsubscribe token from the newsletter link (RFC 8058 one-click)",
  "app/api/plan-notice/confirm/route.ts": "own check: confirmation token from the double opt-in mail (SHA-256 stored, 30-day limit)",
  "app/api/plan-notice/unsubscribe/route.ts": "own check: personal unsubscribe token from the mail (RFC 8058 one-click); deletes only that entry",
  "app/api/community/mails/route.ts": "own check: personal token from a community mail (RFC 8058 one-click); switches off that one kind of mail",
  "app/api/forum/search/route.ts": "public search in solved forum threads",
  "app/api/metrics/track/route.ts": "anonymous page-view tracking",
  "app/api/profile/[slug]/route.ts": "public profiles; private ones answer 403",
  "app/api/profile/[slug]/avatar/route.ts": "avatar of a public profile, fetched by the server from cdn.discordapp.com only; private ones answer 404",
  "app/api/security/headers/route.ts": "public description of the site's security headers",
  "app/api/security/patches/route.ts": "public security changelog",
  "app/api/legal/[document]/route.ts": "legal texts of the website as PDF",
  "app/api/share-picture/route.tsx": "picture for shared links; draws only words this site has signed (HMAC), everything else answers 404",
  "app/api/server-settings/route.ts": "static pointer to the real endpoints, no data",
  "app/api/central/v1/[...path]/route.ts": "own check in lib/uplytech/central.ts: ES256 pass for one request and a right per address, 404 while it is off (uplytech-assertion.test.ts, uplytech-central.test.ts)",
  "app/api/webhooks/uplytech/route.ts": "own check in lib/uplytech/webhook.ts: HMAC over time and body, 404 without a secret (uplytech-plans.test.ts)",
  "app/api/external/queue/route.ts": "own check: per-guild API token, SHA-256 compared against the guild's apiTokens",
}

// Single handlers without a check in files whose other handlers are checked.
const PUBLIC_HANDLERS: Record<string, string> = {
  "app/api/i18n/[language]/route.ts GET": "texts of the website in one language, as a script for every visitor; no personal data",
  "app/api/overlay/[secret]/route.ts GET": "overlay for a stream: the 192-bit secret in the address is the permission, answers only title, artist and cover (connections.test.ts)",
  "app/api/reviews/route.ts GET": "public list of reviews that staff have approved",
  "app/api/status-summary/route.ts GET": "public: whether the bot runs and how fast it answers, no per-guild data",
  "app/api/blog/route.ts GET": "public list of published blog posts",
  "app/api/blog/[id]/comments/route.ts GET": "public comments of a blog post",
  "app/api/bot/usage/route.ts GET": "public usage totals (stream, command and incident counters), no per-guild data",
  "app/api/auth/sso/route.ts POST": "SAML ACS stub, answers 501 without reading the request",
  "app/api/discord/interactions/route.ts GET": "health answer {ok:true} for Discord's endpoint check, no data",
  "app/api/subscriptions/route.ts POST": "constant 405 answer (subscriptions come from the Stripe checkout), reads nothing",
  // Public handlers that check a caller only to personalise (R7b-3: the
  // check does not end the handler, so it is not an access check).
  "app/api/blog/[id]/route.ts GET": "public published post; a staff caller also sees scheduled posts",
  "app/api/blog/[id]/reactions/route.ts GET": "public reaction counts; a verified caller also gets their own reaction",
  "app/api/forum/threads/route.ts GET": "public forum threads",
  "app/api/donate/route.ts POST": "public donation checkout; a verified caller gets their saved billing name and address",
}

const ROOT = path.join(process.cwd(), "app", "api")
const ALL_ROUTES = (fs.readdirSync(ROOT, { recursive: true }) as string[])
  .map((file) => "app/api/" + file.split(path.sep).join("/"))
  .filter((file) => ROUTE_FILE.test(file))
  .sort()
const source = (file: string) => fs.readFileSync(file, "utf8")
const ROUTES = ALL_ROUTES.filter((file) => /verifyRequestForUser|requireUser\(|requireTeam\(/.test(source(file)))

// A guildId taken from the request: query, path params or the JSON body.
const GUILD_FROM_REQUEST =
  /get\(\s*["'](guildId|guild_id|serverId)["']\s*\)|\b(body|payload|data|parsed|json|params|query|input|raw|updates)\??\.(guildId|guild_id)\b|\)\.guildId\b|\{[^}]*\bguildId\b[^}]*\}\s*=\s*(await\s+)?(body|payload|data|parsed|json|params|await\s+(req|request)\.json\(\)|await\s+params)/

// Routes that act on a guildId from the request and check callers somehow.
const GUILD_ROUTES = ALL_ROUTES.filter((file) => GUILD_FROM_REQUEST.test(source(file)) && AUTH_CHECK_TEXT.test(source(file)))

// Guild routes where a 2xx for a foreign guild is correct, with the reason.
const GUILD_ROUTE_EXCEPTIONS: Record<string, string> = {}

const PAGES_ROOT = path.join(process.cwd(), "pages", "api")
const PAGES_ROUTES = fs.existsSync(PAGES_ROOT)
  ? (fs.readdirSync(PAGES_ROOT, { recursive: true }) as string[])
      .map((file) => "pages/api/" + file.split(path.sep).join("/"))
      .filter((file) => /\.(ts|js)$/.test(file))
      .sort()
  : []

// pages/api handlers without their own check, with the reason.
const PUBLIC_PAGES: Record<string, string> = {
  "pages/api/socket.ts": "attaches the Socket.IO server; each socket is checked on connect and per room",
  "pages/api/init-socket.ts": "re-export of pages/api/socket.ts",
}

type Patchable = Record<string, unknown>
const dbExports = db as unknown as Patchable
 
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
        .filter(([key]) => key !== "updatedAt" && key !== "generatedAt" && key !== "recordedAt")
        .map(([key, entry]) => [key, withoutTimestamps(entry)]),
    )
  }
  return value
}

const ctx = () => ({ params: Promise.resolve({ id: "x", guildId: FOREIGN_GUILD, slug: "x" }) })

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
    victimIsAdmin = false
    const mod = load(file)
    for (const method of METHODS) {
      if (typeof mod[method] !== "function") continue
      const res = await mod[method](build(file, method, ATTACKER, true), ctx())
      assert.ok(REFUSED.includes(res.status), `${method} expected a refusal, got ${res.status}`)
    }
  })
}

// Minimal NextApiRequest/NextApiResponse pair for pages/api handlers.
const callPagesHandler = async (file: string, method: string) => {
   
  const handler = (require("@/" + file.replace(/\.(ts|js)$/, "")) as { default: (req: unknown, res: unknown) => Promise<void> }).default
  let status = 200
  const res = {
    statusCode: 200,
    status(code: number) {
      status = code
      this.statusCode = code
      return this
    },
    json() {
      return this
    },
    setHeader() {
      return this
    },
    end() {
      return this
    },
    socket: {},
  }
  await handler(
    {
      method,
      headers: { authorization: `Bearer ${ATTACKER_KEY}`, cookie: `discord_user_id=${ATTACKER}` },
      query: { discordId: ATTACKER, guildId: FOREIGN_GUILD },
      body: { discordId: ATTACKER, guildId: FOREIGN_GUILD, settings: {} },
      cookies: { discord_user_id: ATTACKER },
    },
    res,
  )
  return status
}

test("pages/api discovery covers every handler", () => {
  for (const file of PAGES_ROUTES) {
    const checked = AUTH_CHECK_TEXT.test(source(file))
    assert.ok(checked || file in PUBLIC_PAGES, `${file} has no auth check and is not listed in PUBLIC_PAGES`)
  }
})

for (const file of PAGES_ROUTES) {
  if (file in PUBLIC_PAGES) continue
  test(`${file}: the attacker's user key is refused`, async () => {
    for (const method of ["GET", "POST"]) {
      const status = await callPagesHandler(file, method)
      assert.ok(REFUSED.includes(status), `${method} expected a refusal, got ${status}`)
    }
  })
}
