/**
 * Support ticket threads hold names, emails and attachments. Only a verified
 * caller may read or answer a ticket: staff any ticket, everyone else only
 * their own. A discordId in the query without a valid session or key is not
 * an identity, and members cannot accept or decline (partner role) tickets.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import * as db from "@/lib/db"
import * as core from "@/lib/community/core"
import * as audit from "@/lib/team/audit"
import * as notifications from "@/lib/email-notifications"

const OWNER = "111111111111111111"
const STRANGER = "222222222222222222"
const ADMIN = "333333333333333333"
const keyFor = (id: string) => `vbk_${id}_signature`

const ticket = {
  id: "t1",
  name: "Owner",
  email: "owner@example.test",
  subject: "Partner request",
  topic: "Partner",
  status: "waiting",
}
const thread = {
  ...ticket,
  messages: [{ id: "m1", ticketId: "t1", role: "member", authorId: OWNER, body: "hi" }],
}

type Patchable = Record<string, unknown>
const dbExports = db as unknown as Patchable
const mailExports = notifications as unknown as Patchable
const originals: Array<[Patchable, string, unknown]> = []
const patch = (target: Patchable, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

const effects = { appended: 0, statusUpdates: [] as string[], roles: [] as string[] }

test.beforeEach(() => {
  effects.appended = 0
  effects.statusUpdates = []
  effects.roles = []
  patch(dbExports, "verifyUserApiKey", (key: string, id: string) => key === keyFor(id))
  patch(dbExports, "getStoredUserProfile", async (id: string) => ({ id, email: null, guilds: [] }))
  patch(dbExports, "getUserRole", async (id: string) => (id === ADMIN ? "admin" : "member"))
  patch(dbExports, "getUserContact", async (id: string) => ({
    email: id === OWNER ? "owner@example.test" : "stranger@example.test",
    phone: null,
    stripeCustomerId: null,
  }))
  patch(dbExports, "getUserSubscriptions", async () => [])
  patch(dbExports, "getContactMessageThread", async (id: string) => (id === "t1" ? thread : null))
  patch(dbExports, "getContactMessageById", async (id: string) => (id === "t1" ? ticket : null))
  patch(dbExports, "appendContactMessageThread", async () => {
    effects.appended += 1
    return { id: "m2" }
  })
  patch(dbExports, "updateContactMessage", async (_id: string, update: { status: string }) => {
    effects.statusUpdates.push(update.status)
    return ticket
  })
  patch(dbExports, "setUserRole", async (_id: string, role: string) => {
    effects.roles.push(role)
  })
  patch(dbExports, "recordBotActivityEvent", async () => undefined)
  patch(core as unknown as Patchable, "slowDown", async () => undefined)
  patch(audit as unknown as typeof dbExports, "auditTeam", async () => "entry")
  patch(mailExports, "sendTicketEventEmail", async () => undefined)
})

test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const params = { params: Promise.resolve({ id: "t1" }) }
const get = (discordId: string, key?: string) =>
  new NextRequest(
    new Request(`https://vectobeat.example/api/support-tickets/t1?discordId=${discordId}`, {
      headers: key ? { authorization: `Bearer ${key}` } : {},
    }),
  )
const post = (discordId: string, key: string | undefined, status: string) => {
  const form = new FormData()
  form.set("message", "reply")
  form.set("status", status)
  return new NextRequest(
    new Request(`https://vectobeat.example/api/support-tickets/t1?discordId=${discordId}`, {
      method: "POST",
      headers: key ? { authorization: `Bearer ${key}` } : {},
      body: form,
    }),
  )
}

 
const route = () => require("@/app/api/support-tickets/[id]/route")

test("ticket GET without a valid session is refused even with a discordId", async () => {
  assert.equal((await route().GET(get(ADMIN), params)).status, 401)
  assert.equal((await route().GET(get(ADMIN, keyFor(STRANGER)), params)).status, 401)
})

test("ticket POST without a valid session cannot act as an admin", async () => {
  const res = await route().POST(post(ADMIN, undefined, "accepted"), params)
  assert.equal(res.status, 401)
  assert.equal(effects.appended, 0)
  assert.deepEqual(effects.roles, [])
})

test("a member cannot read or answer someone else's ticket", async () => {
  assert.equal((await route().GET(get(STRANGER, keyFor(STRANGER)), params)).status, 404)
  const res = await route().POST(post(STRANGER, keyFor(STRANGER), "open"), params)
  assert.equal(res.status, 404)
  assert.equal(effects.appended, 0)
})

test("the owner may read and answer, but not accept the partner ticket", async () => {
  assert.equal((await route().GET(get(OWNER, keyFor(OWNER)), params)).status, 200)
  const accepted = await route().POST(post(OWNER, keyFor(OWNER), "accepted"), params)
  assert.equal(accepted.status, 403)
  assert.deepEqual(effects.roles, [])
  const reply = await route().POST(post(OWNER, keyFor(OWNER), "waiting"), params)
  assert.equal(reply.status, 201)
  assert.equal(effects.appended, 1)
})

test("staff may accept a partner ticket", async () => {
  const res = await route().POST(post(ADMIN, keyFor(ADMIN), "accepted"), params)
  assert.equal(res.status, 201)
  assert.deepEqual(effects.statusUpdates, ["accepted"])
  assert.deepEqual(effects.roles, ["partner"])
})
