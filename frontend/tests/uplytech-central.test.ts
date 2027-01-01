/** /api/central/v1: who gets in, what each right opens, and that everything is written into VectoBeat and its log. */
import test from "node:test"
import assert from "node:assert/strict"
import { uplytech } from "@/lib/uplytech/config"
import { endGrants, givePlan, withdrawPlan } from "@/lib/uplytech/grants"
import { memoryStore } from "@/lib/uplytech/store"
import { BASE, handleCentral, ENV, config, keys, CENTRAL_ROUTES, world, GUILD, PERSON, pass, withDatabase, actor, until } from "./support/uplytech-central"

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
