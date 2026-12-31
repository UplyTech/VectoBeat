/** Licences at UplyTech: five minutes fresh, a day without an answer, the webhook, and VectoBeat always first. */
import test from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { createBreaker } from "@/lib/uplytech/client"
import { setupOf, uplytech } from "@/lib/uplytech/config"
import { centralPlans, createPlanReader } from "@/lib/uplytech/plans"
import { memoryStore } from "@/lib/uplytech/store"
import { receiveWebhook, signatureFits } from "@/lib/uplytech/webhook"
import { createFakePrisma, type Row } from "./fake-prisma"

const GUILD = "123456789012345678"
const OTHER = "223456789012345678"
const ENV = { NODE_ENV: "production", UPLYTECH_ENABLED: "true", UPLYTECH_API_URL: "https://api.test/", UPLYTECH_API_KEY: "utk_secret", UPLYTECH_WEBHOOK_SECRET: "a".repeat(32) }
const MINUTE = 60_000

const world = (env: Record<string, string> = ENV) => {
  const state = { now: 1_800_000_000_000, away: false, asked: [] as Array<{ url: string; body: any; headers: Record<string, string> }>, plans: { [GUILD]: "pro" } as Record<string, string>, until: null as string | null }
  const fetcher = (async (url: string, init: RequestInit) => {
    const body = init.body ? JSON.parse(String(init.body)) : null
    state.asked.push({ url, body, headers: init.headers as Record<string, string> })
    if (state.away) throw new Error("away")
    return Response.json(body.subject_refs.map((ref: string) => ({ licensed: ref in state.plans, tier: state.plans[ref] ?? "free", features: [], license_id: null, expires_at: state.until, subject: { type: "discord_guild", ref } })))
  }) as unknown as typeof fetch
  const store = memoryStore(() => state.now)
  const reader = createPlanReader({ config: () => uplytech(env), store, now: () => state.now, fetcher, breaker: createBreaker(() => state.now), wait: async () => undefined, collectMs: 0 })
  return { state, store, reader }
}

test("an answer counts for five minutes, then it is asked again", async () => {
  const { state, reader } = world()
  assert.equal(await reader.tier(GUILD), "pro")
  state.plans = {}
  state.now += 5 * MINUTE - 1
  assert.equal(await reader.tier(GUILD), "pro")
  assert.equal(state.asked.length, 1)
  state.now += 1
  assert.equal(await reader.tier(GUILD), "free")
  assert.equal(state.asked[0].url, "https://api.test/api/v1/licenses/verify/bulk")
  assert.deepEqual(state.asked[0].body, { product_slug: "vectobeat", subject_type: "discord_guild", subject_refs: [GUILD] })
  assert.equal(state.asked[0].headers["X-API-Key"], "utk_secret")
})

test("questions at the same time share one request", async () => {
  const { state, reader } = world()
  assert.deepEqual(await Promise.all([reader.tier(GUILD), reader.tier(OTHER), reader.tier(GUILD)]), ["pro", "free", "pro"])
  assert.equal(state.asked.length, 1)
})

test("while UplyTech is away the last answer counts for a day, and nobody asks all the time", async () => {
  const { state, reader } = world()
  await reader.tier(GUILD)
  state.away = true
  state.now += 6 * MINUTE
  const before = state.asked.length
  assert.equal(await reader.tier(GUILD), "pro")
  const tried = state.asked.length
  assert.equal(tried, before + 2, "asked once and once more")
  await reader.tier(GUILD)
  assert.equal(await reader.tier(OTHER), "free")
  assert.equal(state.asked.length, tried, "rests after a failure")
  state.now += 23 * 60 * MINUTE
  assert.equal(await reader.tier(GUILD), "pro")
  state.now += 60 * MINUTE
  assert.equal(await reader.tier(GUILD), "free")
})

test("a slow API holds nobody up", async () => {
  const reader = createPlanReader({ config: () => uplytech(ENV), store: memoryStore(), fetcher: (() => new Promise(() => undefined)) as unknown as typeof fetch, breaker: createBreaker(), collectMs: 0, mostMs: 20, timeoutMs: 50 })
  const start = Date.now()
  assert.equal(await reader.tier(GUILD), "free")
  assert.ok(Date.now() - start < 1000)
})

test("a licence that ends in between stops at its end", async () => {
  const { state, reader } = world()
  state.until = new Date(state.now + MINUTE).toISOString()
  assert.equal(await reader.tier(GUILD), "pro")
  state.now += 2 * MINUTE
  assert.equal(await reader.tier(GUILD), "free")
})

test("names of plans can be translated, unknown ones count as free", async () => {
  const { state, reader } = world({ ...ENV, UPLYTECH_TIER_MAP: "team:pro" })
  state.plans = { [GUILD]: "team", [OTHER]: "gold" }
  assert.equal(await reader.tier(GUILD), "pro")
  assert.equal(await reader.tier(OTHER), "free")
})

test("switched off, without a key or with an unusable address nothing is asked", async () => {
  for (const env of [{ ...ENV, UPLYTECH_ENABLED: "" }, { ...ENV, UPLYTECH_API_KEY: "" }, { ...ENV, UPLYTECH_API_URL: "http://api.test" }, { ...ENV, UPLYTECH_API_URL: "https://user:pw@api.test" }]) {
    const { state, reader } = world(env)
    assert.equal(await reader.tier(GUILD), "free")
    assert.equal(state.asked.length, 0)
  }
  assert.equal(uplytech({}), null)
  assert.equal(setupOf({}).on, false)
  assert.ok(!JSON.stringify(setupOf(ENV)).includes("utk_secret"))
})

const SECRET = "s".repeat(32)
const signed = (body: string, seconds: number, secret = SECRET) => `t=${seconds},v1=${createHmac("sha256", secret).update(`${seconds}.${body}`).digest("hex")}`
const NOW = 1_800_000_000_000
const config = uplytech({ ...ENV, UPLYTECH_WEBHOOK_SECRET: `${"o".repeat(32)},${SECRET}` })
const hook = (body: string, signature: string | null) => new Request("https://vectobeat.test/api/webhooks/uplytech", { method: "POST", body, headers: signature ? { "x-uplytech-signature": signature } : {} })

test("the signature covers time and body", () => {
  assert.ok(signatureFits(signed("{}", NOW / 1000), "{}", ["x".repeat(32), SECRET], NOW))
  assert.ok(!signatureFits(signed("{}", NOW / 1000), "{ }", [SECRET], NOW))
  assert.ok(!signatureFits(signed("{}", NOW / 1000 - 301), "{}", [SECRET], NOW), "too old")
  assert.ok(!signatureFits(signed("{}", NOW / 1000 + 301), "{}", [SECRET], NOW), "from the future")
  assert.ok(!signatureFits(signed("{}", NOW / 1000).replace(/t=\d+/, `t=${NOW / 1000 + 1}`), "{}", [SECRET], NOW), "changed time")
  for (const header of [null, "", "v1=ab", `t=1,v1=${"g".repeat(64)}`, `t=${NOW / 1000},v1=ab`]) assert.ok(!signatureFits(header, "{}", [SECRET], NOW))
  assert.ok(!signatureFits(signed("{}", NOW / 1000), "{}", [], NOW))
})

test("a webhook about plans empties the store, for one server or for all", async () => {
  const changed: Array<string | undefined> = []
  const told: string[] = []
  const send = (message: unknown, secret = SECRET) => {
    const body = JSON.stringify(message)
    return receiveWebhook(hook(body, signed(body, NOW / 1000, secret)), { config, now: NOW, changed: async (id) => changed.push(id), tellBot: async (id) => told.push(id), seen: () => undefined })
  }
  assert.equal((await send({ event: "entitlement.changed", data: { product: "vectobeat", subject_type: "discord_guild", subject_ref: GUILD } })).status, 200)
  assert.equal((await send({ event: "license.revoked", data: { license_id: "l1", product_id: 4 } })).body.used, true)
  assert.equal((await send({ event: "entitlement.changed", data: { product: "other", subject_ref: GUILD } })).body.used, false)
  assert.equal((await send({ event: "invoice.paid" })).body.used, false)
  assert.equal((await send({ event: "license.revoked" }, "w".repeat(32))).status, 401)
  assert.deepEqual(changed, [GUILD, undefined])
  assert.deepEqual(told, [GUILD])
})

test("a webhook without a secret does not exist, and a long one is not read", async () => {
  assert.equal((await receiveWebhook(hook("{}", null), { config: null })).status, 404)
  assert.equal((await receiveWebhook(hook("{}", null), { config: uplytech({ ...ENV, UPLYTECH_WEBHOOK_SECRET: "short" }) })).status, 404)
  assert.equal((await receiveWebhook(hook("x".repeat(70_000), null), { config })).status, 413)
})

test("after a change the plan is asked for again, and the old one stays if nobody answers", async () => {
  const { state, reader } = world()
  await reader.tier(GUILD)
  state.plans = { [GUILD]: "starter" }
  state.now += 1000
  await reader.changed(GUILD)
  state.now += 1
  assert.equal(await reader.tier(GUILD), "starter")
  state.away = true
  await reader.changed()
  state.now += 1
  assert.equal(await reader.tier(GUILD), "starter")
})

const prisma = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db")

test("VectoBeat comes first: a bought plan, an unpaid one and Pro days win, only an empty server gets the licence", async () => {
  const saved = { ...process.env }
  const plan = centralPlans.tier
  const client = prisma.getPrismaClient
  const tables: Record<string, Row[]> = { subscription: [], proDay: [] }
  prisma.getPrismaClient = () => createFakePrisma(tables)
  let asked = 0
  centralPlans.tier = async () => {
    asked += 1
    return "enterprise"
  }
  try {
    assert.equal(await db.getGuildSubscriptionTier(GUILD), "free", "off")
    assert.deepEqual(await db.getServerTiers([GUILD]), {}, "off")
    assert.equal(asked, 0)
    Object.assign(process.env, ENV)
    assert.equal(await db.getGuildSubscriptionTier(GUILD), "enterprise")
    assert.deepEqual(await db.getServerTiers([GUILD]), { [GUILD]: "enterprise" })
    for (const [status, tier, expected] of [["active", "starter", "starter"], ["active", "free", "free"], ["past_due", "pro", "pro"], ["unpaid", "pro", "free"], ["canceled", "pro", "enterprise"]] as const) {
      tables.subscription = [{ id: "sub_1", guildId: GUILD, status, tier, updatedAt: new Date() }]
      assert.equal(await db.getGuildSubscriptionTier(GUILD), expected, status)
    }
    tables.subscription = []
    tables.proDay = [{ guildId: GUILD, startsAt: new Date(0), endsAt: new Date(Date.now() + 1e9) }]
    assert.equal(await db.getGuildSubscriptionTier(GUILD), "pro")
  } finally {
    centralPlans.tier = plan
    prisma.getPrismaClient = client
    for (const key of Object.keys(ENV)) if (!(key in saved)) delete process.env[key]
    Object.assign(process.env, saved)
  }
})
