/** /api/central/v1: who gets in, what each right opens, and that everything is written into VectoBeat and its log. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { generateKeyPairSync, sign } from "node:crypto"
import { deleteUserAccount } from "@/lib/account-deletion"
import { uplytech } from "@/lib/uplytech/config"
import { connectAccount, disconnectAccount, linkState } from "@/lib/uplytech/account"
import { createBreaker } from "@/lib/uplytech/client"
import { centralSales, companyState, forgetCompany, refreshCompany, vatLine } from "@/lib/uplytech/company"
import { sendEvents, tellUplytech } from "@/lib/uplytech/events"
import { tellBuyer } from "@/lib/uplytech/end-bought"
import { FOLLOW_UP_MARKER } from "@/lib/yearly-follow-up"
import { endGrants, givePlan, withdrawPlan } from "@/lib/uplytech/grants"
import { memoryStore } from "@/lib/uplytech/store"
import { readUplytech } from "@/lib/uplytech/state"
import { paymentsEnabled } from "@/lib/payments"
import { createFakePrisma, type Row } from "./fake-prisma"

const prisma = require("@/lib/prisma") as Record<string, unknown>
const { handleCentral, CENTRAL_ROUTES, BASE } = require("@/lib/uplytech/central") as typeof import("@/lib/uplytech/central")

const GUILD = "123456789012345678"
const PERSON = "111111111111111111"
const ENV = { UPLYTECH_ENABLED: "true", UPLYTECH_API_URL: "https://api.test", UPLYTECH_API_KEY: "utk_very_secret", UPLYTECH_CENTRAL_ACCESS: "true", UPLYTECH_EVENTS_PATH: "/api/v1/services/events", UPLYTECH_ACCOUNT_LINK: "true", UPLYTECH_WEBHOOK_SECRET: "whsec_very_secret_too" }
const config = uplytech(ENV)!
const pair = generateKeyPairSync("ec", { namedCurve: "P-256" })
const keys = async (kid: string) => (kid === "k1" ? pair.publicKey : null)
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
let counter = 0

const pass = (method: string, address: string, scopes: string[], more: Record<string, unknown> = {}) => {
  const now = Math.floor(Date.now() / 1000)
  const text = `${encode({ alg: "ES256", kid: "k1" })}.${encode({ iss: "https://api.test", aud: "svc:vectobeat", sub: "usr_7", scopes, htm: method, htu: address, iat: now, exp: now + 60, jti: `central-${++counter}`, ...more })}`
  return `${text}.${sign("sha256", Buffer.from(text), { key: pair.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`
}

const world = () => {
  const tables: Record<string, Row[]> = { teamAudit: [], subscription: [], proDay: [], userProfile: [{ discordId: PERSON, username: "kim" }], contactMessage: [], contactMessageThread: [], supportMail: [], serverSetting: [], uplytechAccount: [], uplytechEvent: [], automationAction: [] }
  const db = createFakePrisma(tables, { uplytechEvent: { tries: 0, nextAt: new Date(0), createdAt: new Date(0) }, uplytechAccount: { linkedAt: new Date() } }) as Record<string, any>
  const store = memoryStore()
  const ask = async (method: string, address: string, scopes: string[], { body, more, limit = async () => 0 }: { body?: unknown; more?: Record<string, unknown>; limit?: (_key: string) => Promise<number> } = {}) => {
    const url = new URL(`${BASE}${address}`, "https://vectobeat.test")
    const request = new Request(url, { method, headers: { authorization: `Bearer ${pass(method, url.pathname, scopes, more)}` }, ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }) })
    const response = await handleCentral(request, { config, keys, store, limit, db })
    return { status: response.status, body: await response.json(), headers: response.headers }
  }
  return { tables, db, store, ask }
}
const withDatabase = async (db: unknown, work: () => Promise<void>) => {
  const before = prisma.getPrismaClient
  prisma.getPrismaClient = () => db
  try {
    await work()
  } finally {
    prisma.getPrismaClient = before
  }
}

test("switched off there is nothing, and without a pass nobody gets in", async () => {
  const request = () => new Request(`https://vectobeat.test${BASE}/status`)
  assert.equal((await handleCentral(request(), { config: null })).status, 404)
  assert.equal((await handleCentral(request(), { config: uplytech({ ...ENV, UPLYTECH_CENTRAL_ACCESS: "" }) })).status, 404)
  const refused = await handleCentral(request(), { config, keys, store: memoryStore() })
  assert.equal(refused.status, 401)
  assert.deepEqual(await refused.json(), { error: "unauthorized" }, "says nothing about the reason")
})

test("every address asks for exactly its own right", async () => {
  const all = [...new Set(CENTRAL_ROUTES.map((route) => route.scope))]
  for (const route of CENTRAL_ROUTES) {
    const { ask, tables } = world()
    const address = route.path.replace("{guildId}", GUILD).replace("{accountId}", PERSON).replace("{ticketId}", "t1")
    const answer = await ask(route.method, address, [...all.filter((scope) => scope !== route.scope), "*", "admin"], route.method === "GET" || route.method === "DELETE" ? {} : { body: {} })
    assert.equal(answer.status, 403, `${route.method} ${route.path}`)
    assert.equal(answer.body.scope, route.scope)
    assert.equal(tables.teamAudit.length, 0)
    assert.ok(route.method === "GET" ? route.scope.endsWith("read") : route.scope.endsWith("write"), route.path)
  }
})

test("unknown addresses, wrong methods, foreign servers, too many requests, broken bodies", async () => {
  const { ask } = world()
  assert.equal((await ask("GET", "/keys", ["vectobeat:read"])).status, 404)
  assert.equal((await ask("GET", "/guilds/..%2F1/plan", ["vectobeat:plans:read"])).status, 404)
  const wrong = await ask("POST", "/status", ["vectobeat:read"], { body: {} })
  assert.equal(wrong.status, 405)
  assert.equal(wrong.headers.get("allow"), "GET")
  assert.equal((await ask("GET", `/guilds/${GUILD}/plan`, ["vectobeat:plans:read"], { more: { guild: "999999999999999999" } })).status, 403)
  assert.equal((await ask("GET", "/accounts", ["vectobeat:accounts:read"], { more: { guild: GUILD } })).status, 403, "a pass for one server shows no accounts")
  const slow = await ask("GET", "/status", ["vectobeat:read"], { limit: async (key) => (key === "usr_7" ? 12 : 0) })
  assert.equal(slow.status, 429)
  assert.equal(slow.headers.get("retry-after"), "12")
  assert.equal((await ask("PUT", `/guilds/${GUILD}/plan`, ["vectobeat:plans:write"], { body: "[1]" })).status, 400)
  assert.equal((await ask("PUT", `/guilds/${GUILD}/plan`, ["vectobeat:plans:write"], { body: "x".repeat(70_000) })).status, 413)
  assert.equal((await ask("GET", "/status", ["vectobeat:read"])).status, 200)
})

test("looking at personal data is written down first, with UplyTech and the person", async () => {
  const { ask, tables, db } = world()
  tables.contactMessage.push({ id: "t1", name: "Kim", email: "kim@example.test", subject: "Hello", message: "Help", status: "open", priority: "normal", createdAt: new Date(0), updatedAt: new Date(0), response: null, topic: null, discordId: null })
  const answer = await ask("GET", "/tickets/t1", ["vectobeat:tickets:read"])
  assert.equal(answer.status, 200)
  assert.equal(answer.body.ticket.id, "t1")
  const [entry] = tables.teamAudit
  assert.deepEqual([entry.actorId, entry.actorName, entry.area, entry.action, entry.target], ["uplytech:usr_7", "UplyTech", "tickets", "view_ticket", "t1"])
  const broken = new Proxy(db, { get: (target, name) => (name === "teamAudit" ? { create: async () => { throw new Error("away") } } : Reflect.get(target, name)) })
  const url = `${BASE}/tickets/t1`
  const refused = await handleCentral(new Request(`https://vectobeat.test${url}`, { headers: { authorization: `Bearer ${pass("GET", url, ["vectobeat:tickets:read"])}` } }), { config, keys, store: memoryStore(), limit: async () => 0, db: broken })
  assert.equal(refused.status, 503)
})

test("an answer to a ticket goes the way of the team area", async () => {
  const { ask, tables, db } = world()
  tables.contactMessage.push({ id: "t1", name: "Kim", email: "", subject: "Hello", message: "Help", status: "open", source: "chat", discordId: PERSON })
  await withDatabase(db, async () => {
    const answer = await ask("POST", "/tickets/t1/answers", ["vectobeat:tickets:write"], { body: { text: "Try again now." } })
    assert.deepEqual([answer.status, answer.body.delivered], [200, true])
  })
  assert.deepEqual([tables.contactMessageThread[0].authorId, tables.contactMessageThread[0].authorName, tables.contactMessageThread[0].role], ["uplytech:usr_7", "UplyTech", "support"])
  assert.deepEqual([tables.teamAudit[0].action, tables.teamAudit[0].ok], ["answer_ticket", true])
  assert.equal((await ask("PATCH", "/tickets/t1", ["vectobeat:tickets:write"], { body: { assign: PERSON } })).status, 400, "who takes care is decided here")
})

test("settings: checked like in the panel, without secrets, written into history and log", async () => {
  const { ask, tables, db } = world()
  tables.serverSetting.push({ guildId: GUILD, discordId: PERSON, settings: { webhookSecret: "hidden!", apiTokens: [{ hash: "h" }] } })
  await withDatabase(db, async () => {
    const read = await ask("GET", `/guilds/${GUILD}/settings`, ["vectobeat:settings:read"])
    assert.equal(read.body.tier, "free")
    for (const secret of ["webhookSecret", "webhookEndpoint", "apiTokens"]) assert.ok(!(secret in read.body.settings), secret)
    const write = (settings: unknown) => ask("PATCH", `/guilds/${GUILD}/settings`, ["vectobeat:settings:write"], { body: { settings } })
    for (const key of ["webhookSecret", "apiTokens", "customDomain", "__proto__x", "nope"]) {
      const refused = await write({ [key]: "x" })
      assert.deepEqual([refused.status, refused.body.error, refused.body.fields], [400, "unknown_setting", [key]])
    }
    assert.equal((await write({})).status, 400)
    const saved = await write({ queueLimit: 40_000 })
    assert.equal(saved.status, 200)
    assert.equal(saved.body.settings.queueLimit, 100, "the plan is the limit")
    assert.deepEqual(saved.body.adjusted, ["queueLimit"])
  })
  assert.equal(tables.serverSetting[0].settings.queueLimit, 100)
  const entry = tables.teamAudit.find((row) => row.action === "change_settings")!
  assert.deepEqual([entry.target, entry.details.fields, entry.ok], [GUILD, "queueLimit", true])
})

const actor = { discordId: "uplytech:usr_7", name: "UplyTech" }
const until = () => new Date(Date.now() + 30 * 86_400_000).toISOString()

test("a given plan stands in VectoBeat's table, costs nothing, ends by itself and can be taken back", async () => {
  const { tables, db } = world()
  const told: string[] = []
  const deps = { db, tellBot: async (id: string) => told.push(id) }
  await withDatabase(db, async () => {
    await givePlan({ actor, guildId: GUILD, tier: "pro", until: until(), accountId: PERSON }, deps)
    assert.equal(tables.subscription.length, 1)
    assert.deepEqual([tables.subscription[0].id, tables.subscription[0].tier, tables.subscription[0].monthlyPrice, tables.subscription[0].status], [`uplytech_${GUILD}`, "pro", 0, "active"])
    await givePlan({ actor, guildId: GUILD, tier: "enterprise", until: until(), accountId: PERSON }, deps)
    assert.deepEqual([tables.subscription.length, tables.subscription[0].tier], [1, "enterprise"])
    await withdrawPlan({ actor, guildId: GUILD }, deps)
    assert.equal(tables.subscription[0].status, "canceled")
    await assert.rejects(withdrawPlan({ actor, guildId: GUILD }, deps), /no_plan/)
    await givePlan({ actor, guildId: GUILD, tier: "pro", until: until(), accountId: PERSON }, deps)
    assert.equal(await endGrants(deps), 0)
    assert.equal(await endGrants({ ...deps, now: new Date(Date.now() + 31 * 86_400_000) }), 1)
    assert.equal(tables.subscription[0].status, "canceled")
  })
  assert.deepEqual(tables.teamAudit.map((row) => row.action), ["give_plan", "give_plan", "withdraw_plan", "give_plan"])
  assert.equal(told.length, 5)
})

test("a given plan never replaces one of VectoBeat, and nonsense is refused before anything happens", async () => {
  const { tables, db } = world()
  for (const status of ["active", "trialing", "past_due"]) {
    tables.subscription = [{ id: "sub_1", guildId: GUILD, status, tier: "starter" }]
    await assert.rejects(givePlan({ actor, guildId: GUILD, tier: "pro", until: until(), accountId: PERSON }, { db }), /own_plan/)
  }
  tables.subscription = []
  for (const [more, code] of [[{ tier: "free" }, /unknown_tier/], [{ tier: "gold" }, /unknown_tier/], [{ until: "2001-01-01T00:00:00Z" }, /invalid_until/], [{ until: "2100-01-01T00:00:00Z" }, /invalid_until/], [{ until: undefined }, /invalid_until/], [{ accountId: "x" }, /account_needed/], [{ accountId: "222222222222222222" }, /account_not_found/]] as const) {
    const input = { actor, guildId: GUILD, tier: "pro" as unknown, until: until() as unknown, accountId: PERSON as unknown }
    await assert.rejects(givePlan(Object.assign(input, more), { db }), code)
  }
  assert.deepEqual([tables.subscription.length, tables.teamAudit.length], [0, 0])
})

const DAY = 86_400_000
/** Stripe as far as it is needed here. Remembers what was asked. */
const fakeStripe = (subscription: Record<string, unknown>, followUp: string | null = null) => {
  const calls: string[] = []
  return {
    calls,
    stripe: {
      subscriptions: { retrieve: async () => subscription as never, update: async () => void calls.push("at period end"), cancel: async () => void calls.push("cancel") },
      subscriptionSchedules: { retrieve: async () => ({ metadata: (followUp ? { followUp } : {}) as Record<string, string> }), release: async () => void calls.push("release") },
    },
  }
}
const paidUntil = Math.floor((Date.now() + 20 * DAY) / 1000)
const running = { id: "sub_1", status: "active", cancel_at_period_end: false, items: { data: [{ current_period_end: paidUntil }] } }

const dates = { currentPeriodStart: new Date(), currentPeriodEnd: new Date(paidUntil * 1000), createdAt: new Date(), updatedAt: new Date() }

test("a bought plan ends at Stripe first, at the end of the paid time or right away", async () => {
  const { tables, db } = world()
  const mails: Array<{ text: string }> = []
  const shop = fakeStripe(running)
  const told: unknown[] = []
  const deps = { db, tellBot: async () => undefined, stripe: shop.stripe, tell: async (input: unknown) => void told.push(input) }
  await withDatabase(db, async () => {
    tables.subscription = [{ id: "sub_1", discordId: PERSON, guildId: GUILD, status: "active", tier: "pro", monthlyPrice: 14.99, ...dates }]
    const [soft] = await withdrawPlan({ actor, guildId: GUILD, reason: "closed" }, deps)
    assert.deepEqual([shop.calls, tables.subscription[0].status, soft.endsAt], [["at period end"], "active", new Date(paidUntil * 1000).toISOString()])
    const [hard] = await withdrawPlan({ actor, guildId: GUILD, when: "now" }, deps)
    assert.deepEqual([shop.calls.at(-1), tables.subscription[0].status, hard.paidUntil], ["cancel", "canceled", soft.endsAt])
    await assert.rejects(withdrawPlan({ actor, guildId: GUILD, when: "tomorrow" }, deps), /invalid_when/)
    // Set by the team by hand: nothing to end at Stripe, nobody to write to.
    tables.subscription = [{ id: "manual_1", discordId: PERSON, guildId: GUILD, status: "active", tier: "pro", monthlyPrice: 14.99, ...dates }]
    await withdrawPlan({ actor, guildId: GUILD }, deps)
    assert.deepEqual([tables.subscription[0].status, shop.calls.length, told.length], ["canceled", 2, 2])
  })
  assert.deepEqual(tables.teamAudit.map((row) => row.action), ["end_bought_plan", "end_bought_plan", "end_bought_plan"])
  await tellBuyer({ row: { discordId: PERSON, tier: "pro", guildName: "Friday" } as never, endsAt: new Date("2027-02-01T12:00:00Z"), when: "now", reason: "Closed" }, { userContact: { findUnique: async () => ({ email: "kim@example.test" }) }, userPreference: { findUnique: async () => ({ preferredLanguage: "de" }) } } as never, (async (mail: { text: string }) => void mails.push(mail)) as never)
  assert.match(mails[0].text, /Pro für „Friday“ zum 1\. Februar 2027/)
  assert.match(mails[0].text, /Grund: Closed/)
})

test("nothing changes when Stripe is away or somebody set up a schedule by hand", async () => {
  const { tables, db } = world()
  tables.subscription = [{ id: "sub_1", discordId: PERSON, guildId: GUILD, status: "active", tier: "pro" }]
  const foreign = fakeStripe({ ...running, schedule: "sched_1" })
  await assert.rejects(withdrawPlan({ actor, guildId: GUILD }, { db, stripe: foreign.stripe }), /foreign_schedule/)
  const away = { ...foreign.stripe, subscriptions: { ...foreign.stripe.subscriptions, retrieve: async () => { throw new Error("down") } } }
  await assert.rejects(withdrawPlan({ actor, guildId: GUILD, when: "now" }, { db, stripe: away }), /service_away/)
  assert.deepEqual([foreign.calls, tables.subscription[0].status], [[], "active"])
  const ours = fakeStripe({ ...running, schedule: "sched_2" }, FOLLOW_UP_MARKER)
  await withdrawPlan({ actor, guildId: GUILD }, { db, stripe: ours.stripe, tellBot: async () => undefined, tell: async () => undefined })
  assert.deepEqual(ours.calls, ["release", "at period end"])
})

test("a plan without an end stays, and says so", async () => {
  const { tables, db, ask } = world()
  await withDatabase(db, async () => {
    await givePlan({ actor, guildId: GUILD, tier: "pro", until: null, accountId: PERSON }, { db, tellBot: async () => undefined })
    assert.equal(await endGrants({ db, now: new Date("2090-01-01") }), 0)
    const { body } = await ask("GET", "/plans", ["vectobeat:plans:read"])
    assert.equal(body.plans[0].until, null)
  })
  assert.equal(tables.subscription[0].status, "active")
})

test("a given plan does not keep anybody from deleting the account", async () => {
  const { tables, db } = world()
  tables.subscription = [{ id: `uplytech_${GUILD}`, discordId: PERSON, guildId: GUILD, status: "active", tier: "pro" }]
  tables.uplytechAccount = [{ discordId: PERSON, accountId: "7" }]
  assert.equal((await deleteUserAccount(PERSON, db, () => null)).ok, true)
  assert.deepEqual([tables.subscription.length, tables.uplytechAccount.length], [0, 0])
  tables.subscription = [{ id: "sub_1", discordId: PERSON, guildId: GUILD, status: "active", tier: "pro" }]
  assert.deepEqual(await deleteUserAccount(PERSON, db, () => null), { ok: false, reason: "active_subscription" })
})

const client = (fetcher: unknown) => ({ fetcher: fetcher as typeof fetch, store: memoryStore(), breaker: createBreaker(), wait: async () => undefined })

test("events wait until they have arrived and carry an ID against doubles", async () => {
  const { tables, db } = world()
  await tellUplytech("server.joined", {}, { config: uplytech({ ...ENV, UPLYTECH_EVENTS_PATH: "" }), db })
  await tellUplytech("server.joined", {}, { config: null, db })
  assert.equal(tables.uplytechEvent.length, 0, "off means that nothing is stored")
  await tellUplytech("plan.changed", { guild_id: GUILD, tier: "pro", status: "active", until: null }, { config, db })
  const now = new Date()
  assert.equal(await sendEvents({ config, db, now, client: client(async () => { throw new Error("away") }) }), 0)
  assert.equal(tables.uplytechEvent[0].tries, 1)
  assert.equal(+tables.uplytechEvent[0].nextAt - +now, 120_000)
  const sent: any[] = []
  const good = client(async (url: string, init: any) => { sent.push({ url, id: init.headers["Idempotency-Key"], body: JSON.parse(init.body) }); return new Response(null, { status: 204 }) })
  assert.equal(await sendEvents({ config, db, now, client: good }), 0, "not due yet")
  assert.equal(await sendEvents({ config, db, now: new Date(+now + 121_000), client: good }), 1)
  assert.equal(tables.uplytechEvent.length, 0)
  assert.equal(sent[0].url, "https://api.test/api/v1/services/events")
  assert.equal(sent[0].id, sent[0].body.id)
  assert.deepEqual([sent[0].body.event, sent[0].body.product, sent[0].body.data.guild_id], ["plan.changed", "vectobeat", GUILD])
  tables.uplytechEvent = [{ id: "e1", event: "server.joined", data: {}, tries: 9, nextAt: new Date(0), createdAt: new Date(0) }]
  await sendEvents({ config, db, now, client: client(async () => new Response("no", { status: 422 })) })
  assert.equal(tables.uplytechEvent.length, 0, "given up after ten tries")
})

test("the account is connected only on request, only the own one, and can be disconnected", async () => {
  const { tables, db } = world()
  const answers = (body: unknown, status = 200) => ({ config, db, client: client(async () => Response.json(body, { status })) })
  assert.deepEqual(await linkState(PERSON, { config: null, db }), { offered: false, account: null, accountUrl: null })
  await assert.rejects(connectAccount(PERSON, { config: null, db }), /not_found/)
  await assert.rejects(connectAccount(PERSON, answers({}, 404)), /no_account/)
  await assert.rejects(connectAccount(PERSON, answers({}, 500)), /service_away/)
  await assert.rejects(connectAccount(PERSON, answers({ user_id: 7, username: "kim", discord_id: "222222222222222222" })), /service_away/)
  assert.equal(tables.uplytechAccount.length, 0)
  await connectAccount(PERSON, answers({ user_id: 7, username: "kim", discord_id: PERSON, discord_username: "kim" }))
  assert.equal((await linkState(PERSON, { config, db })).account?.name, "kim")
  await disconnectAccount(PERSON, { db })
  assert.equal(tables.uplytechAccount.length, 0)
})

test("company data only fill in what is open, and sales need a fresh yes and an empty PAYMENTS_ENABLED", async () => {
  forgetCompany()
  const env = { ...ENV, UPLYTECH_COMPANY_DATA: "true", UPLYTECH_SALES: "true" }
  const both = uplytech(env)
  const open = "[[OFFEN: tax]]"
  assert.equal(paymentsEnabled(env), false, "nobody has answered yet")
  assert.equal(vatLine(open, "de", env), open)
  const deps = client(async (url: string) => Response.json(url.includes("readiness") ? { paid_plans_allowed: true } : { legal_name: "Somebody Else", address: {}, vat: { vat_id: null, notice_text: "Keine Umsatzsteuer [x](javascript:1)" } }))
  assert.equal(await refreshCompany({ config: both, client: deps, store: deps.store }), null)
  assert.equal(paymentsEnabled(env), true)
  assert.equal(paymentsEnabled({ ...env, PAYMENTS_ENABLED: "false" }), false, "ours counts")
  assert.equal(paymentsEnabled({ ...env, UPLYTECH_SALES: "" }), false)
  assert.equal(paymentsEnabled({ ...env, UPLYTECH_ENABLED: "" }), false)
  assert.equal(vatLine("Our own line", "de", env), "Our own line")
  assert.ok(!/[[\]]/.test(vatLine(open, "de", env)))
  assert.equal(vatLine(open, "en", env), open, "no English text, so it stays open")
  assert.deepEqual(companyState(env).differs, ["name"])
  const away = client(async () => { throw new Error("away") })
  assert.equal(await refreshCompany({ config: both, client: away, store: deps.store }), "away")
  assert.equal(centralSales(env), true, "the last answer counts for a day")
  assert.equal(centralSales(env, Date.now() + 25 * 3_600_000), false)
  forgetCompany()
})

test("the page of the team shows names and times, never a secret", async () => {
  const { db, store } = world()
  const state = await readUplytech({ env: ENV, db, store, plans: { held: async () => [{ guildId: GUILD, tier: "pro", until: null, at: new Date().toISOString() }] } })
  const text = JSON.stringify(state)
  assert.ok(!text.includes("very_secret"))
  assert.equal(state.host, "api.test")
  assert.equal(state.licenses[0].used, true)
  const off = await readUplytech({ env: {}, db, store })
  assert.deepEqual([off.on, off.missing.includes("UPLYTECH_ENABLED"), Object.values(off.parts).some(Boolean)], [false, true, false])
})

test("the description of the interface names the same addresses and rights as the code", () => {
  const file = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "docs", "central-api.openapi.json"), "utf8"))
  const described = Object.entries(file.paths as Record<string, Record<string, any>>).flatMap(([address, methods]) =>
    Object.entries(methods).filter(([method]) => method !== "parameters").map(([method, entry]) => `${method.toUpperCase()} ${address} ${entry["x-scope"]}`))
  assert.deepEqual(described.sort(), CENTRAL_ROUTES.map((route) => `${route.method} ${route.path} ${route.scope}`).sort())
})
