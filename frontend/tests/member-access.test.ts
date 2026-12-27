import test from "node:test"
import assert from "node:assert/strict"
import type { NextRequest } from "next/server"
import { createMemberHandler } from "@/lib/member-access"

const MIA = "123456789012345678"
const request = {} as NextRequest

const setup = (options: { access?: string; signedIn?: boolean; guilds?: string[]; tooMany?: boolean } = {}) => {
  const calls: unknown[][] = []
  const handler = createMemberHandler({
    verifyUser: (async () => ({ valid: options.signedIn !== false, user: { guilds: (options.guilds ?? ["42"]).map((id) => ({ id })) } })) as any,
    readSettings: (async () => ({ memberAccess: options.access ?? "take_part", playerLight: "accent", brandingAccentColor: "#112233", webhookSecret: "secret" })) as any,
    limit: async () => !options.tooMany,
    call: async (...args) => {
      calls.push(args)
      return { status: 200, body: { result: "ok" } }
    },
  })
  return { calls, ask: (action = "state", data?: unknown) => handler(request, { guildId: "42", discordId: MIA, action, data }) }
}

test("only signed-in people who are on the server get in", async () => {
  for (const [options, status, error] of [
    [{ signedIn: false }, 401, "unauthorized"],
    [{ guilds: ["7"] }, 403, "not_a_member"],
    [{ access: "none" }, 403, "members_off"],
    [{ access: undefined as unknown as string, guilds: [] }, 403, "not_a_member"],
  ] as const) {
    const { ask, calls } = setup(options as any)
    assert.deepEqual(await ask(), { status, body: { error } })
    assert.equal(calls.length, 0)
  }
})

test("look only means look only", async () => {
  const { ask, calls } = setup({ access: "look" })
  assert.equal((await ask("state")).status, 200)
  assert.equal((await ask("lyrics")).status, 200)
  assert.deepEqual((await ask("request", { query: "x" })).body, { error: "members_look_only" })
  assert.deepEqual((await ask("vote")).body, { error: "members_look_only" })
  assert.equal(calls.length, 2)
})

test("the state brings the colours of the server along, and no other setting", async () => {
  const { ask } = setup()
  assert.deepEqual((await ask("state")).body, { result: "ok", look: { light: "accent", accent: "#112233" } })
  assert.deepEqual((await ask("lyrics")).body, { result: "ok" })
})

test("the bot gets the real person and nothing but the needed fields", async () => {
  const { ask, calls } = setup()
  await ask("request", { query: "x", actorId: "1", teamMember: false })
  await ask("vote", { id: "abc" })
  assert.deepEqual(calls, [
    ["42", "member-request", { query: "x", actorId: MIA }],
    ["42", "member-vote", { id: "abc", actorId: MIA }],
  ])
})

test("other actions of the bot are out of reach, and too many requests stop", async () => {
  assert.equal((await setup().ask("skip")).status, 404)
  assert.equal((await setup().ask("constructor")).status, 404)
  assert.deepEqual(await setup({ tooMany: true }).ask(), { status: 429, body: { error: "too_many_requests" } })
})
