import test from "node:test"
import assert from "node:assert/strict"
import type { NextRequest } from "next/server"
import { createMusicHandler } from "@/lib/panel-music"
import { parseTeam } from "@/lib/panel-team"

const request = {} as NextRequest
const MEMBER = "123456789012345678"
const base = { guildId: "42", discordId: MEMBER }

const setup = (options: { manager?: boolean; signedIn?: boolean; team?: boolean; left?: boolean; tier?: string } = {}) => {
  const calls: unknown[][] = []
  const handler = createMusicHandler({
    verifyManager: (async () => (options.manager ? { ok: true } : { ok: false, status: options.signedIn === false ? 401 : 403, code: options.signedIn === false ? "unauthorized" : "guild_not_accessible" })) as any,
    verifyUser: (async () => ({ valid: options.signedIn !== false, user: { guilds: options.left ? [] : [{ id: "42" }] } })) as any,
    teamMember: async () => options.team ?? false,
    fetchTier: (async () => options.tier ?? "free") as any,
    call: async (...args) => {
      calls.push(args)
      return { status: 200, body: { ok: true } }
    },
  })
  return { handler, calls }
}

test("a manager controls the player on the free plan", async () => {
  const { handler, calls } = setup({ manager: true })
  assert.equal((await handler(request, { ...base, action: "skip" })).status, 200)
  assert.deepEqual(calls, [["42", "skip", { actorId: MEMBER }]])
})

test("the caller cannot pretend to be someone else towards the bot", async () => {
  const { handler, calls } = setup({ manager: true })
  await handler(request, { ...base, action: "play", data: { query: "x", actorId: "1" } })
  assert.deepEqual(calls[0][2], { query: "x", actorId: MEMBER })
})

test("strangers and signed-out visitors are refused before the bot is asked", async () => {
  for (const [options, status] of [[{}, 403], [{ signedIn: false }, 401]] as const) {
    const { handler, calls } = setup(options)
    assert.equal((await handler(request, { ...base, action: "state" })).status, status)
    assert.equal(calls.length, 0)
  }
})

test("team members use the music but do not change DJ roles or the schedule", async () => {
  const { handler } = setup({ team: true, tier: "pro" })
  assert.equal((await handler(request, { ...base, action: "pause" })).status, 200)
  assert.equal((await handler(request, { ...base, action: "playlist-edit" })).status, 200)
  for (const action of ["dj-set", "schedule-save", "schedule-delete", "schedule-options", "recap-options"]) {
    assert.deepEqual((await handler(request, { ...base, action })).body, { error: "managers_only" })
  }
})

test("whoever has left the Discord server is out of the team as well", async () => {
  const { handler, calls } = setup({ team: true, left: true })
  assert.equal((await handler(request, { ...base, action: "skip" })).status, 403)
  assert.equal(calls.length, 0)
})

test("playlists need Starter and the schedule needs Pro", async () => {
  assert.equal((await setup({ manager: true }).handler(request, { ...base, action: "playlists" })).status, 402)
  assert.equal((await setup({ manager: true, tier: "starter" }).handler(request, { ...base, action: "playlists" })).status, 200)
  assert.equal((await setup({ manager: true, tier: "starter" }).handler(request, { ...base, action: "schedule" })).status, 402)
})

test("everyone in the panel decides about their own statistics, on every plan", async () => {
  const { handler, calls } = setup({ team: true })
  assert.equal((await handler(request, { ...base, action: "me-stats-set", data: { on: true, actorId: "1" } })).status, 200)
  assert.deepEqual(calls[0][2], { on: true, teamMember: true, actorId: MEMBER })
})

test("only known actions and numeric server ids reach the bot", async () => {
  const { handler, calls } = setup({ manager: true })
  assert.equal((await handler(request, { ...base, action: "constructor" })).status, 404)
  assert.equal((await handler(request, { ...base, guildId: "42/../control", action: "state" })).status, 400)
  assert.equal(calls.length, 0)
})

test("broken team entries are dropped", () => {
  assert.deepEqual(parseTeam({ panelTeam: [{ discordId: MEMBER, name: "Kaya", addedAt: "t" }, { discordId: "x" }, null] }), [{ discordId: MEMBER, name: "Kaya", addedAt: "t" }])
  assert.deepEqual(parseTeam(null), [])
})

test("a mood becomes search words on the server, never words from the browser", async () => {
  const { handler, calls } = setup({ manager: true })
  assert.equal((await handler(request, { ...base, action: "mood", data: { mood: "focus", queries: ["something else"], channelId: "11" } })).status, 200)
  const [, action, data] = calls[0] as [string, string, { queries: string[]; channelId: string }]
  assert.equal(action, "mood")
  assert.ok(data.queries.length > 2 && !data.queries.includes("something else"))
  assert.equal(data.channelId, "11")
  assert.equal((await handler(request, { ...base, action: "mood", data: { mood: "rage" } })).status, 400)
  assert.equal(calls.length, 1)
})

test("the look of the record belongs to people who manage the server", async () => {
  assert.equal((await setup({ team: true }).handler(request, { ...base, action: "label", data: { value: "logo" } })).status, 403)
  assert.equal((await setup({ team: true }).handler(request, { ...base, action: "search", data: { query: "a" } })).status, 200)
})
