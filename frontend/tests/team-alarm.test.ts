/** Alarms for the team: only for the urgent cases, to Discord and by mail, once an hour each, without customer data. And the numbers of the day. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { alarm, alarmSetup, ALARMS, type AlarmKind } from "@/lib/team/alarm"
import { countServer, readNumbers } from "@/lib/team/numbers"
import { createFakePrisma, type Row } from "./fake-prisma"

const ENV = { TEAM_ALERT_WEBHOOK: "https://discord.com/api/webhooks/1/abc", TEAM_ALERT_EMAIL: "team@example.org", NEXT_PUBLIC_URL: "https://vectobeat.test" }
const world = (env: Row = ENV) => {
  const sent: Row[] = []
  const mails: Row[] = []
  const seen = new Set<string>()
  const deps = {
    env,
    fetcher: (async (url: string, init: RequestInit) => { sent.push({ url: String(url), body: JSON.parse(String(init.body)) }); return new Response(null, { status: 204 }) }) as unknown as typeof fetch,
    mail: async (mail: Row) => { mails.push(mail); return { delivered: true } },
    first: async (key: string) => !seen.has(key) && Boolean(seen.add(key)),
  }
  return { sent, mails, deps: deps as never }
}

test("an alarm goes to the channel and by mail, and the same one only once an hour", async () => {
  const { sent, mails, deps } = world()
  assert.equal(await alarm("bot-away", {}, deps), true)
  assert.equal(await alarm("bot-away", {}, deps), false)
  assert.equal(await alarm("insult", { key: "a", path: "/community/moderation" }, deps), true)
  assert.equal(await alarm("insult", { key: "b" }, deps), true)
  assert.deepEqual([sent.length, mails.length], [3, 3])
  assert.equal(sent[1].body.embeds[0].url, "https://vectobeat.test/community/moderation")
  assert.deepEqual(sent[0].body.allowed_mentions, { parse: [] })
  assert.equal(mails[0].about, "needed")
  assert.equal(mails[0].to, "team@example.org")
})

test("each way works alone, a wrong address is not used", async () => {
  assert.deepEqual(alarmSetup({}), { webhook: null, email: null })
  assert.equal(alarmSetup({ TEAM_ALERT_WEBHOOK: "https://evil.test/api/webhooks/1/abc" }).webhook, null)
  const none = world({})
  assert.equal(await alarm("bot-away", {}, none.deps), false)
  const mailOnly = world({ TEAM_ALERT_EMAIL: "team@example.org" })
  assert.equal(await alarm("same-error", { count: 7 }, mailOnly.deps), true)
  assert.deepEqual([mailOnly.sent.length, mailOnly.mails.length], [0, 1])
  assert.match(String(mailOnly.mails[0].subject), /7/)
})

test("a channel that does not answer stops neither the mail nor the work around it", async () => {
  const { mails, deps } = world()
  assert.equal(await alarm("payment", {}, { ...(deps as Row), fetcher: async () => Promise.reject(new Error("down")) } as never), true)
  assert.equal(mails.length, 1)
})

test("every urgent case has words and a place that calls it", () => {
  const code = ["lib/push/bot-watch.ts", "lib/community/discord-bridge.ts", "app/api/webhooks/stripe/route.ts", "lib/contract-cancellation.ts", "lib/community/moderation.ts", "lib/settings/service.ts", "lib/license/service.ts"].map((file) => fs.readFileSync(file, "utf8")).join("\n")
  for (const kind of Object.keys(ALARMS) as AlarmKind[]) {
    assert.ok(ALARMS[kind](3).de && ALARMS[kind](3).en)
    assert.ok(code.includes(`alarm("${kind}"`), kind)
  }
})

test("numbers of the day: servers that came and went, how far they got, money only for the leads", async () => {
  const now = new Date("2026-12-30T12:00:00Z")
  const hour = (n: number) => new Date(now.getTime() - n * 3_600_000)
  const tables: Record<string, Row[]> = {
    teamDay: [],
    botMetricSnapshot: [{ recordedAt: hour(30), guildCount: 90, incidents24h: 0 }, { recordedAt: hour(1), guildCount: 100, incidents24h: 2 }],
    serverSetting: [{ guildId: "1" }, { guildId: "2" }, { guildId: "9" }],
    serverProgress: [{ guildId: "1" }],
    subscription: [{ status: "active", monthlyPrice: 4.99 }, { status: "active", monthlyPrice: 9.99 }, { status: "canceled", monthlyPrice: 9.99 }],
  }
  const db = createFakePrisma(tables, { teamDay: { joined: 0, lost: 0 } })
  await countServer("joined", db, now)
  await countServer("joined", db, now)
  await countServer("lost", db, now)
  const deps = { db, now, env: { TEAM_MONTHLY_COSTS: "20,50" }, servers: async () => ["1", "2", "3"], errors: async () => 4 }
  const all = await readNumbers("admin", deps)
  assert.deepEqual([all.servers, all.before, all.today, all.outages, all.errors], [100, 90, { joined: 2, lost: 1 }, 2, 4])
  assert.deepEqual(all.setUp, { servers: 3, opened: 2, played: 1 })
  assert.deepEqual(all.money, { income: 14.98, costs: 20.5 })
  assert.equal(all.days.length, 14)
  assert.equal((await readNumbers("support", deps)).money, null)
  assert.equal((await readNumbers("admin", { ...deps, env: {}, errors: async () => Promise.reject(new Error("x")) })).errors, null)
})
