/** Support from the side of the customer: chat and Discord end in the same tickets, looking into a panel needs a yes, the bot around the clock is granted by the team. */
import test from "node:test"
import assert from "node:assert/strict"
import { askAccess, decideAccess, panelOf, stateOfAccess } from "@/lib/support/access"
import { alwaysOnState, askAlwaysOn, decideAlwaysOn, isAlwaysOn } from "@/lib/support/always-on"
import { answerInTicket, myTickets, openTicket } from "@/lib/support/customer"
import { QUESTIONS } from "@/lib/support/questions"
import { findArticle } from "@/lib/guide"
import { answerTicket, readTicket } from "@/lib/team/tickets"
import { createFakePrisma, type Row } from "./fake-prisma"

const ACTOR = { discordId: "900000000000000009", name: "Kim" }
const ME = "111111111111111111"
const GUILD = { id: "333333333333333333", name: "Lounge" }
const code = (expected: string) => (error: { code?: string }) => error.code === expected
const world = () => {
  const tables: Record<string, Row[]> = { contactMessage: [], contactMessageThread: [], teamAudit: [], supportAccess: [], alwaysOnRequest: [], communityOutbox: [], userContact: [], supportMail: [] }
  const defaults = { contactMessage: { response: null, assignedTo: null, createdAt: new Date(1000), updatedAt: new Date(1000) }, contactMessageThread: { attachments: null }, supportAccess: { state: "waiting", createdAt: new Date(), endsAt: null, decidedBy: null }, alwaysOnRequest: { decidedBy: null } }
  return { tables, db: createFakePrisma(tables, defaults) }
}
const state = { connected: true, paused: false, volume: 70, queueLength: 3, listeners: [{ name: "Mila" }], nowPlaying: { title: "Geheimes Lied" }, channelId: "5" }
const call = async () => ({ status: 200, body: { ok: true, result: state } })
const ask = (db: Row, more: Row = {}) => openTicket({ discordId: ME, name: "Ada", source: "chat", topic: "sound", message: "Kein Ton", guild: GUILD, ...more } as never, { db, call })

test("chat and Discord land in the list of the team, the state of the bot only with a yes", async () => {
  const { tables, db } = world()
  await ask(db)
  assert.equal(tables.contactMessage[0].botState, undefined)
  const { id } = await ask(db, { source: "discord", withState: true })
  const row = tables.contactMessage[1]
  assert.deepEqual([row.source, row.guildName, row.discordId, row.email], ["discord", "Lounge", ME, ""])
  assert.deepEqual(row.botState, { reachable: true, connected: true, playing: true, paused: false, volume: 70, queue: 3, listeners: 1 })
  assert.doesNotMatch(JSON.stringify(row.botState), /Geheimes|Mila/)
  const detail = await readTicket(id, db)
  assert.equal(detail.customer.id, ME)
  assert.equal(detail.ticket.guild?.name, "Lounge")
  assert.equal(detail.messages.length, 1, "the first message only once")
})

test("nonsense and floods are refused", async () => {
  const { db } = world()
  await assert.rejects(ask(db, { message: "  " }), code("empty"))
  await assert.rejects(ask(db, { source: "mail" }), code("unknown_way"))
  for (let i = 0; i < 5; i++) await ask(db)
  await assert.rejects(ask(db), code("too_many_tickets"))
})

test("people read and answer only their own tickets, and an answer opens a solved one again", async () => {
  const { tables, db } = world()
  const { id } = await ask(db)
  tables.contactMessage[0].status = "resolved"
  await answerInTicket({ discordId: ME, name: "Ada", id, message: "Doch nicht" }, { db })
  assert.equal(tables.contactMessage[0].status, "open")
  await assert.rejects(answerInTicket({ discordId: "222222222222222222", name: "Bo", id, message: "x" }, { db }), code("not_found"))
  const mine = await myTickets(ME, { db })
  assert.deepEqual(mine[0].messages.map((entry) => [entry.team, entry.body]), [[false, "Kein Ton"], [false, "Doch nicht"]])
  assert.deepEqual(await myTickets("222222222222222222", { db }), [])
})

test("the answer goes where the question came from: a message on Discord, no mail without an address", async () => {
  const { tables, db } = world()
  const { id } = await ask(db, { source: "discord" })
  const result = await answerTicket({ actor: ACTOR, role: "support", id, text: "Starte ihn neu." }, { db, reply: async () => assert.fail("no address, no mail"), language: async () => "de" })
  assert.deepEqual(result, { delivered: true })
  assert.equal(tables.communityOutbox[0].kind, "support-answer")
  assert.doesNotMatch(JSON.stringify(tables.communityOutbox), /Starte/, "the words stay in the ticket")
  const chat = await ask(db)
  assert.deepEqual(await answerTicket({ actor: ACTOR, role: "support", id: chat.id, text: "Hallo" }, { db }), { delivered: true })
  assert.equal(tables.communityOutbox.length, 1)
})

test("a look into the panel: asked, allowed for a while, written down each time, and ended by the owner", async () => {
  const { tables, db } = world()
  const { id: ticketId } = await ask(db)
  const deps = { db, call, settings: async () => ({ defaultVolume: 70, webhookSecret: "geheim", webhookEndpoint: "https://x", apiTokens: [{ hash: "h" }] }), tier: async () => "free" }
  await assert.rejects(panelOf({ actor: ACTOR, guildId: GUILD.id }, deps as never), code("not_allowed_yet"))
  await askAccess({ actor: ACTOR, ticketId }, deps as never)
  await assert.rejects(askAccess({ actor: ACTOR, ticketId }, deps as never), code("already_asked"))
  await assert.rejects(panelOf({ actor: ACTOR, guildId: GUILD.id }, deps as never), code("not_allowed_yet"))
  const [request] = (await stateOfAccess(GUILD.id, { db })).requests
  await assert.rejects(decideAccess({ discordId: ME, guildId: "444444444444444444", id: request.id, step: "allow", hours: 1 }, { db }), code("not_found"))
  await assert.rejects(decideAccess({ discordId: ME, guildId: GUILD.id, id: request.id, step: "allow", hours: 5000 }, { db }), code("unknown_time"))
  await decideAccess({ discordId: ME, guildId: GUILD.id, id: request.id, step: "allow", hours: 1 }, { db })
  const panel = await panelOf({ actor: ACTOR, guildId: GUILD.id }, deps as never)
  assert.doesNotMatch(JSON.stringify(panel), /geheim|https:\/\/x|"h"/)
  assert.equal(tables.teamAudit.at(-1)?.action, "view_panel")
  assert.deepEqual((await stateOfAccess(GUILD.id, { db })).looks.map((look) => look.name), ["Kim"])
  tables.supportAccess[0].endsAt = new Date(Date.now() - 1000)
  await assert.rejects(panelOf({ actor: ACTOR, guildId: GUILD.id }, deps as never), code("not_allowed_yet"))
  tables.supportAccess[0].endsAt = new Date(Date.now() + 100_000)
  await decideAccess({ discordId: ME, guildId: GUILD.id, id: request.id, step: "end" }, { db })
  await assert.rejects(panelOf({ actor: ACTOR, guildId: GUILD.id }, deps as never), code("not_allowed_yet"))
  await decideAccess({ discordId: ME, guildId: GUILD.id, step: "never" }, { db })
  await assert.rejects(askAccess({ actor: ACTOR, ticketId }, deps as never), code("does_not_want"))
  await decideAccess({ discordId: ME, guildId: GUILD.id, step: "ask_again" }, { db })
  await askAccess({ actor: ACTOR, ticketId }, deps as never)
})

test("the bot around the clock: asked once, granted by the team, until plans are sold", async () => {
  const { tables, db } = world()
  const tell = async () => undefined
  await askAlwaysOn({ discordId: ME, guild: GUILD, reason: "Radio" }, { db, env: {} })
  await askAlwaysOn({ discordId: ME, guild: GUILD, reason: "Radio, nachts" }, { db, env: {} })
  assert.equal(tables.alwaysOnRequest.length, 1)
  assert.equal(await isAlwaysOn(GUILD.id, { db, env: {} }), false)
  await decideAlwaysOn({ actor: ACTOR, guildId: GUILD.id, step: "grant" }, { db, tell })
  assert.equal(await isAlwaysOn(GUILD.id, { db, env: {} }), true)
  assert.equal(await isAlwaysOn(GUILD.id, { db, env: { PAYMENTS_ENABLED: "true" } }), false)
  assert.equal((await alwaysOnState(GUILD.id, { db, env: {} })).state, "granted")
  assert.equal(tables.teamAudit[0].action, "grant_always_on")
  await assert.rejects(askAlwaysOn({ discordId: ME, guild: GUILD, reason: "" }, { db, env: {} }), code("already_granted"))
  await decideAlwaysOn({ actor: ACTOR, guildId: GUILD.id, step: "decline" }, { db, tell })
  assert.equal(await isAlwaysOn(GUILD.id, { db, env: {} }), false)
  await assert.rejects(askAlwaysOn({ discordId: ME, guild: GUILD, reason: "" }, { db, env: { PAYMENTS_ENABLED: "true" } }), code("on_sale"))
})

test("every way through the questions ends at an article that exists, or at us", () => {
  const walk = (list: typeof QUESTIONS, depth = 0) => {
    assert.ok(list.length > 1 && depth < 4)
    for (const entry of list) {
      assert.ok(entry.label.de && entry.label.en)
      if (entry.next) walk(entry.next, depth + 1)
      else {
        assert.ok(entry.topic, entry.label.en)
        for (const slug of entry.articles ?? []) assert.ok(findArticle(slug), slug)
      }
    }
  }
  walk(QUESTIONS)
})
