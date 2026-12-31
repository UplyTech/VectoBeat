/**
 * N4-1: the partner role is granted only when staff really changes a partner
 * ticket to "accepted". N4-5: the support reply mail and the author name
 * follow the caller's DB role, not the free-text authorName in the form.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import * as db from "@/lib/db"
import * as core from "@/lib/community/core"
import * as audit from "@/lib/team/audit"
import * as notifications from "@/lib/email-notifications"

const OWNER = "111111111111111111"
const PARTNER = "444444444444444444"
const ADMIN = "333333333333333333"
const keyFor = (id: string) => `vbk_${id}_signature`

let ticket: Record<string, unknown>
const roles: Record<string, string> = { [ADMIN]: "admin", [PARTNER]: "partner", [OWNER]: "member" }

type Patchable = Record<string, unknown>
const originals: Array<[Patchable, string, unknown]> = []
const patch = (target: Patchable, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
const effects = { roles: [] as string[], mails: [] as Array<Record<string, unknown>>, authors: [] as Array<string | null> }

test.beforeEach(() => {
  ticket = { id: "t1", name: "Owner", email: "owner@example.test", subject: "Partner request", topic: "Partner", status: "waiting" }
  effects.roles = []
  effects.mails = []
  effects.authors = []
  const dbx = db as unknown as Patchable
  patch(dbx, "verifyUserApiKey", (key: string, id: string) => key === keyFor(id))
  patch(dbx, "getStoredUserProfile", async (id: string) => ({
    id,
    username: `user${id.slice(0, 3)}`,
    displayName: id === PARTNER ? "Pat Partner" : null,
    email: null,
    guilds: [],
  }))
  patch(dbx, "getUserRole", async (id: string) => roles[id] ?? "member")
  patch(dbx, "getUserContact", async (id: string) => ({
    email: id === PARTNER ? "owner@example.test" : null,
    phone: null,
    stripeCustomerId: null,
  }))
  patch(dbx, "getContactMessageThread", async () => ({ ...ticket, messages: [{ id: "m1", role: "member", authorId: OWNER, body: "hi" }] }))
  patch(dbx, "getContactMessageById", async () => ticket)
  patch(dbx, "appendContactMessageThread", async (entry: { authorName: string | null }) => {
    effects.authors.push(entry.authorName)
    return { id: "m2" }
  })
  patch(dbx, "updateContactMessage", async () => ticket)
  patch(dbx, "setUserRole", async (_id: string, role: string) => {
    effects.roles.push(role)
  })
  patch(dbx, "recordBotActivityEvent", async () => undefined)
  patch(core as unknown as Patchable, "slowDown", async () => undefined)
  patch(audit as unknown as Patchable, "auditTeam", async () => "entry")
  patch(notifications as unknown as Patchable, "sendTicketEventEmail", async (mail: Record<string, unknown>) => {
    effects.mails.push(mail)
  })
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const params = { params: Promise.resolve({ id: "t1" }) }
const post = (discordId: string, fields: Record<string, string>) => {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.set(k, v)
  return new NextRequest(
    new Request(`https://vectobeat.example/api/support-tickets/t1?discordId=${discordId}`, {
      method: "POST",
      headers: { authorization: `Bearer ${keyFor(discordId)}` },
      body: form,
    }),
  )
}
 
const route = () => require("@/app/api/support-tickets/[id]/route")

test("staff accepting a partner ticket grants the role once", async () => {
  assert.equal((await route().POST(post(ADMIN, { status: "accepted" }), params)).status, 200)
  assert.deepEqual(effects.roles, ["partner"])
})

test("saving an already accepted ticket does not grant the role again", async () => {
  ticket.status = "accepted"
  assert.equal((await route().POST(post(ADMIN, { status: "accepted", message: "note" }), params)).status, 201)
  assert.deepEqual(effects.roles, [])
})

test("a non-staff caller never triggers the partner role, even on an unchanged accepted ticket", async () => {
  ticket.status = "accepted"
  const res = await route().POST(post(PARTNER, { status: "accepted", message: "thanks" }), params)
  assert.equal(res.status, 201)
  assert.deepEqual(effects.roles, [])
})

test("a partner reply is named from the profile and sends no support mail", async () => {
  const res = await route().POST(post(PARTNER, { message: "hello", authorName: "VectoBeat Support" }), params)
  assert.equal(res.status, 201)
  assert.deepEqual(effects.authors, ["Pat Partner"])
  assert.equal(effects.mails.filter((m) => m.event === "response").length, 0)
})

test("a member reply falls back to the username, not the typed name", async () => {
  const res = await route().POST(post(OWNER, { message: "hello", authorName: "VectoBeat Support" }), params)
  assert.equal(res.status, 201)
  assert.deepEqual(effects.authors, [`user${OWNER.slice(0, 3)}`])
  assert.equal(effects.mails.length, 0)
})

test("a staff reply sends the response mail with the staff name", async () => {
  const res = await route().POST(post(ADMIN, { message: "fixed", authorName: "Tim" }), params)
  assert.equal(res.status, 201)
  assert.deepEqual(effects.authors, ["Tim"])
  const mails = effects.mails.filter((m) => m.event === "response")
  assert.equal(mails.length, 1)
  assert.equal(mails[0].responder, "Tim")
})
