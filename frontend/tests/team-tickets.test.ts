/** Tickets of the team area: list, conversation, answer, person in charge, notes that stay inside. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { answerTicket, changeTicket, countWaiting, listTickets, readTicket, ticketPeople } from "@/lib/team/tickets"
import { fillSnippet, SNIPPETS } from "@/lib/team/snippets"
import type { TeamError } from "@/lib/team/errors"
import { createFakePrisma, type Row } from "./fake-prisma"

const ACTOR = { discordId: "9", name: "Kim" }
const day = (n: number) => new Date(Date.UTC(2026, 11, n))
const world = () => {
  const base = { priority: "normal", topic: null, response: null, assignedTo: null }
  const tables: Record<string, Row[]> = {
    contactMessage: [
      { ...base, id: "a", name: "Ada", email: "ada@example.org", subject: "Kein Ton", message: "Hilfe", status: "open", createdAt: day(1), updatedAt: day(5) },
      { ...base, id: "b", name: "Bo", email: "bo@example.org", subject: "Partner", message: "Hallo", status: "waiting", createdAt: day(2), updatedAt: day(4) },
      { ...base, id: "c", name: "Cy", email: "cy@example.org", subject: "Danke", message: "Super", status: "closed", createdAt: day(3), updatedAt: day(3) },
    ],
    contactMessageThread: [
      { id: "1", ticketId: "a", authorId: "1", authorName: "Ada", role: "member", body: "Hilfe", createdAt: day(1) },
      { id: "2", ticketId: "a", authorId: "9", authorName: "Kim", role: "admin", body: "Welcher Server?", createdAt: day(4) },
      { id: "3", ticketId: "b", authorId: "2", authorName: "Bo", role: "member", body: "Hallo", createdAt: day(2) },
    ],
    ticketNote: [], supportMail: [], teamIssueLink: [], teamAudit: [],
    userContact: [{ discordId: "3", email: "cy@example.org" }],
    userProfile: [{ discordId: "1", displayName: "Ada", username: "ada", guildCount: 2, lastSeen: day(5) }, { discordId: "7", displayName: "Lu" }],
    userPreference: [{ discordId: "1", preferredLanguage: "de" }],
    userRole: [{ discordId: "7", role: "support" }, { discordId: "8", role: "developer" }, { discordId: "9", role: "admin" }],
    subscription: [{ id: "s", discordId: "1", guildId: "g", guildName: "Lounge", tier: "pro", status: "active", createdAt: day(1), currentPeriodEnd: day(30) }],
  }
  return { tables, db: createFakePrisma(tables) }
}
const quiet = { language: async () => "de" as const, event: (async () => ({ delivered: true })) as never }

test("the list puts first what waits for us, and who has the last word", async () => {
  const { db } = world()
  const { tickets, total } = await listTickets({}, "9", db)
  assert.deepEqual(tickets.map((ticket) => [ticket.id, ticket.waiting, ticket.source]), [["b", true, "desk"], ["a", false, "desk"]])
  assert.equal(total, 2)
  assert.equal(await countWaiting(db), 1)
  assert.deepEqual((await listTickets({ status: "done" }, "9", db)).tickets.map((ticket) => ticket.id), ["c"])
  assert.deepEqual((await listTickets({ status: "all", q: "ADA@" }, "9", db)).tickets.map((ticket) => ticket.id), ["a"])
  assert.deepEqual((await listTickets({ who: "me" }, "9", db)).tickets, [])
})

test("paid plans stand in front, urgent ones before everybody, and the longest wait on top", async () => {
  const at = (minutes: number) => new Date(Date.UTC(2027, 0, 1, 12, minutes))
  const ticket = (id: string, minutes: number, more: Record<string, unknown> = {}) => ({ id, name: id, email: "", status: "open", priority: "normal", message: "Hallo", createdAt: at(minutes), updatedAt: at(minutes), ...more })
  const db = createFakePrisma({ contactMessage: [ticket("late", 9), ticket("early", 1), ticket("payer", 5, { discordId: "7" }), ticket("server", 6, { guildId: "50" }), ticket("urgent", 8, { priority: "urgent" })], contactMessageThread: [], subscription: [{ id: "s1", discordId: "7", guildId: "1", status: "active", tier: "starter" }, { id: "s2", discordId: "1", guildId: "50", status: "active", tier: "pro" }] }) as never
  assert.deepEqual((await listTickets({}, "9", db)).tickets.map((entry) => entry.id), ["urgent", "payer", "server", "early", "late"])
})

test("a ticket comes with its conversation, the servers and plans of the customer", async () => {
  const { db } = world()
  const detail = await readTicket("a", db)
  assert.deepEqual(detail.messages.map((entry) => [entry.body, entry.team]), [["Hilfe", false], ["Welcher Server?", true]], "the first message only once")
  assert.equal(detail.customer.sure, true)
  assert.deepEqual(detail.customer.plans.map((plan) => [plan.server, plan.tier]), [["Lounge", "pro"]])
  const byAddress = await readTicket("c", db)
  assert.equal(byAddress.customer.id, "3")
  assert.equal(byAddress.customer.sure, false, "an address alone proves nothing")
  await assert.rejects(readTicket("nope", db), (error: TeamError) => error.status === 404)
})

test("an answer is stored, mailed and written into the log without its words", async () => {
  const { tables, db } = world()
  const mails: Array<Record<string, unknown>> = []
  const result = await answerTicket({ actor: ACTOR, role: "support", id: "b", text: "  Gerne.  ", status: "resolved" }, { ...quiet, db, reply: async (input) => { mails.push(input); return { subject: "Re: Partner", delivered: true } } })
  assert.deepEqual(result, { delivered: true })
  assert.equal(tables.contactMessageThread.at(-1)?.body, "Gerne.")
  assert.equal(tables.contactMessage[1].status, "resolved")
  assert.equal(mails[0].text, "Gerne.")
  assert.equal(mails[0].hasDesk, true)
  assert.equal(tables.supportMail[0].direction, "out")
  assert.doesNotMatch(JSON.stringify(tables.teamAudit), /Gerne/)
  await assert.rejects(answerTicket({ actor: ACTOR, role: "support", id: "b", text: " " }, { ...quiet, db }), (error: TeamError) => error.code === "empty")
})

test("if the mail does not go out, the answer stays and we say so", async () => {
  const { tables, db } = world()
  const result = await answerTicket({ actor: ACTOR, role: "support", id: "a", text: "Hallo" }, { ...quiet, db, reply: async () => ({ subject: "x", delivered: false }) })
  assert.equal(result.delivered, false)
  assert.equal(tables.contactMessageThread.at(-1)?.body, "Hallo")
  assert.equal(tables.supportMail.length, 0)
})

test("only people who may answer tickets can take one", async () => {
  const { tables, db } = world()
  await changeTicket({ actor: ACTOR, id: "a", assign: "7" }, { ...quiet, db })
  assert.deepEqual([tables.contactMessage[0].assignedTo, tables.contactMessage[0].assignedName], ["7", "Lu"])
  for (const assign of ["8", "1", { not: "" }, 5]) await assert.rejects(changeTicket({ actor: ACTOR, id: "a", assign }, { ...quiet, db }), (error: TeamError) => error.code === "not_in_team")
  await changeTicket({ actor: ACTOR, id: "a", assign: null }, { ...quiet, db })
  assert.equal(tables.contactMessage[0].assignedTo, null)
  assert.deepEqual((await ticketPeople(db)).map((person) => person.id), ["7", "9"])
})

test("accepting a partner gives the role once, and never takes a team role away", async () => {
  const given: string[] = []
  const roles = { roleOf: async () => "member" as const, giveRole: async (id: string) => { given.push(id); return "partner" as const } }
  const { db } = world()
  await changeTicket({ actor: ACTOR, id: "b", status: "accepted" }, { ...quiet, ...roles, db })
  await changeTicket({ actor: ACTOR, id: "b", status: "accepted" }, { ...quiet, ...roles, db })
  assert.deepEqual(given, ["2"])
  await changeTicket({ actor: ACTOR, id: "b", status: "accepted" }, { ...quiet, ...roles, roleOf: async () => "admin", db: world().db })
  assert.deepEqual(given, ["2"])
})

test("notes stay inside: own table, no mail, not in what customers can load", async () => {
  const { tables, db } = world()
  await changeTicket({ actor: ACTOR, id: "a", note: "Klingt nach Knoten 3" }, { ...quiet, db })
  assert.equal(tables.ticketNote[0].body, "Klingt nach Knoten 3")
  assert.equal(tables.contactMessageThread.length, 3)
  assert.doesNotMatch(JSON.stringify(tables.teamAudit), /Knoten/)
  for (const file of ["app/api/support-tickets/route.ts", "app/api/support-tickets/[id]/route.ts", "components/support-desk.tsx"]) {
    assert.doesNotMatch(fs.readFileSync(path.join(process.cwd(), file), "utf8"), /ticketNote|assignedTo|assignedName/, file)
  }
})

test("ready-made answers exist in both languages and are filled in safely", () => {
  for (const snippet of SNIPPETS) for (const body of Object.values(snippet.body)) assert.ok(body.includes("{name}") && body.includes("{me}"), snippet.id)
  assert.equal(fillSnippet("Hallo {name}, {me}", "$& {me}", "Kim"), "Hallo $& Kim, Kim")
})
