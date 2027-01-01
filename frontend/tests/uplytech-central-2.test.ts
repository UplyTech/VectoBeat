import test from "node:test"
import assert from "node:assert/strict"
import { deleteUserAccount } from "@/lib/account-deletion"
import { uplytech } from "@/lib/uplytech/config"
import { connectAccount, disconnectAccount, linkState } from "@/lib/uplytech/account"
import { centralSales, companyState, forgetCompany, refreshCompany, vatLine } from "@/lib/uplytech/company"
import { sendEvents, tellUplytech } from "@/lib/uplytech/events"
import { tellBuyer } from "@/lib/uplytech/end-bought"
import { FOLLOW_UP_MARKER } from "@/lib/yearly-follow-up"
import { endGrants, givePlan, withdrawPlan } from "@/lib/uplytech/grants"
import { readUplytech } from "@/lib/uplytech/state"
import { paymentsEnabled } from "@/lib/payments"
import { world, fakeStripe, running, withDatabase, PERSON, GUILD, dates, actor, paidUntil, ENV, config, client } from "./support/uplytech-central"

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
