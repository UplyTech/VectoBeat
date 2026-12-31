import test from "node:test"
import assert from "node:assert/strict"
import type { NextRequest } from "next/server"
import { defaultServerFeatureSettings } from "@/lib/server-settings"
import { MOODS, cleanAnswers, clearDraft, playCommand, readDraft, writeDraft } from "@/lib/welcome"
import { createWelcomeHandlers } from "@/lib/welcome-setup"
import { sanitizeSettingsForTier } from "@/app/api/bot/server-settings/route"
import { createMusicHandler } from "@/lib/panel-music"

const request = {} as NextRequest
const base = { guildId: "42", discordId: "123456789012345678" }
const ALL = { channelId: "11", skipMode: "dj", djRoles: ["21"], volume: 40, mood: "focus", autoplay: true }

const setup = (options: { access?: object; tier?: string; bot?: { status: number; body: Record<string, unknown> } } = {}) => {
  const calls: Array<[string, string, Record<string, any>]> = []
  const saved: Array<Record<string, unknown>> = []
  const handlers = createWelcomeHandlers({
    verifyManager: (async () => options.access ?? { ok: true }) as any,
    fetchTier: (async () => options.tier ?? "free") as any,
    call: async (guildId, action, data) => {
      calls.push([guildId, action, data])
      return options.bot ?? { status: 200, body: { ok: true, result: { playlist: null } } }
    },
    readSettings: async () => ({ ...defaultServerFeatureSettings, queueLimit: 80 }),
    saveSettings: async (_guildId, _actor, updates) => {
      saved.push(updates)
      return { ...defaultServerFeatureSettings, ...updates }
    },
    announce: async () => undefined,
  })
  return { ...handlers, calls, saved }
}

test("all answers go to the bot in one request, the rest into the settings", async () => {
  const { save, calls, saved } = setup({ tier: "pro" })
  assert.equal((await save(request, { ...base, answers: ALL })).status, 200)
  assert.equal(calls.length, 1)
  const [guildId, action, data] = calls[0]
  assert.deepEqual([guildId, action], ["42", "setup-save"])
  assert.deepEqual({ ...data, playlist: data.playlist.name }, { actorId: base.discordId, channelId: "11", djRoles: ["21"], volume: 40, autoplay: true, playlist: "start" })
  assert.equal(saved.length, 1)
  assert.equal(saved[0].skipMode, "dj")
  assert.equal(saved[0].aiRecommendations, true)
  assert.equal(saved[0].queueLimit, 80, "other settings stay as they are")
})

test("Free saves no playlist and no autoplay", async () => {
  const { save, calls, saved } = setup()
  await save(request, { ...base, answers: { ...ALL, skipMode: "vote" } })
  assert.deepEqual(calls[0][2], { actorId: base.discordId, channelId: "11", volume: 40 })
  assert.equal(saved[0].skipMode, "vote")
  assert.equal(saved[0].aiRecommendations, false)
})

test("switching autoplay off is possible on every plan", async () => {
  const { save, calls } = setup()
  await save(request, { ...base, answers: { autoplay: false } })
  assert.deepEqual(calls[0][2], { actorId: base.discordId, autoplay: false })
})

test("skipped questions are not written at all", async () => {
  const { save, calls, saved } = setup({ tier: "pro" })
  assert.equal((await save(request, { ...base, answers: {} })).status, 200)
  assert.equal(calls.length + saved.length, 0)
  await save(request, { ...base, answers: { channelId: null } })
  assert.deepEqual(calls[0][2], { actorId: base.discordId, channelId: null })
  assert.equal(saved.length, 0)
})

test("when the bot refuses, the settings stay untouched and the reason comes back", async () => {
  const { save, saved } = setup({ bot: { status: 409, body: { error: "role_missing" } } })
  assert.deepEqual(await save(request, { ...base, answers: ALL }), { status: 409, body: { error: "role_missing" } })
  assert.equal(saved.length, 0)
})

test("only people who manage the server get in", async () => {
  const { save, info, calls } = setup({ access: { ok: false, status: 403, code: "guild_not_accessible" } })
  assert.equal((await save(request, { ...base, answers: ALL })).status, 403)
  assert.equal((await info(request, base)).status, 403)
  assert.equal((await setup().save(request, { ...base, guildId: "42/../1", answers: ALL })).status, 400)
  assert.equal(calls.length, 0)
})

test("the start of the page says what the plan includes", async () => {
  const bot = { status: 200, body: { ok: true, result: { volume: 100 } } }
  const includes = async (tier: string) => (await setup({ tier, bot }).info(request, base)).body.includes
  assert.deepEqual(await includes("free"), { playlists: false, autoplay: false })
  assert.deepEqual(await includes("starter"), { playlists: true, autoplay: false })
  assert.deepEqual(await includes("pro"), { playlists: true, autoplay: true })
  assert.equal((await setup({ bot: { status: 404, body: { error: "bot_not_on_server" } } }).info(request, base)).status, 404)
})

test("answers from outside are checked", () => {
  assert.deepEqual(cleanAnswers({ channelId: "x", skipMode: "nobody", volume: "loud", mood: "constructor", autoplay: "yes" }), {})
  assert.deepEqual(cleanAnswers({ volume: 180 }), { volume: 100 })
  assert.deepEqual(cleanAnswers({ volume: -4.2 }), { volume: 0 })
  assert.deepEqual(cleanAnswers({ skipMode: "dj", djRoles: [] }), {}, "DJ only needs a role")
  assert.deepEqual(cleanAnswers({ skipMode: "vote", djRoles: ["21"] }), { skipMode: "vote" })
  assert.deepEqual(cleanAnswers(null), {})
})

test("the draft survives a reload, per server", () => {
  const store = new Map<string, string>()
  const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) }
  writeDraft(storage, "1", { step: 3, answers: { volume: 30, skipMode: "vote" } })
  assert.deepEqual(readDraft(storage, "1"), { step: 3, answers: { volume: 30, skipMode: "vote" } })
  assert.deepEqual(readDraft(storage, "2"), { step: 0, answers: {} })
  store.set([...store.keys()][0], '{"step":99,"answers":{"volume":-5}}')
  assert.deepEqual(readDraft(storage, "1"), { step: 4, answers: { volume: 0 } })
  store.set([...store.keys()][0], "broken")
  assert.deepEqual(readDraft(storage, "1"), { step: 0, answers: {} })
  clearDraft(storage, "1")
  assert.equal(store.size, 0)
  const blocked = { getItem: () => { throw new Error("blocked") }, setItem: () => { throw new Error("blocked") }, removeItem: () => { throw new Error("blocked") } }
  writeDraft(blocked, "1", { step: 1, answers: {} })
  assert.deepEqual(readDraft(blocked, "1"), { step: 0, answers: {} })
})

test("the last screen offers a command that fits the mood", () => {
  assert.equal(playCommand(undefined), "/play")
  assert.equal(playCommand("focus"), `/play query:${MOODS[1].searches[0]}`)
  for (const mood of MOODS) assert.ok(mood.searches.length >= 3 && mood.searches.every((entry) => entry.length <= 100))
})

test("skipMode is a setting for every plan and unknown values fall back", () => {
  const stored = (skipMode: unknown) => sanitizeSettingsForTier({ ...defaultServerFeatureSettings, skipMode } as any, "free").skipMode
  for (const mode of ["auto", "everyone", "vote", "dj"]) assert.equal(stored(mode), mode)
  assert.equal(stored("nobody"), "auto")
  assert.equal(stored(undefined), "auto")
})

test("the bot learns who is only in the team, and nobody can hide it", async () => {
  const sent: Array<Record<string, unknown>> = []
  const handler = (manager: boolean) =>
    createMusicHandler({
      verifyManager: (async () => (manager ? { ok: true } : { ok: false, status: 403, code: "guild_not_accessible" })) as any,
      verifyUser: (async () => ({ valid: true, user: { guilds: [{ id: base.guildId }] } })) as any,
      teamMember: async () => true,
      fetchTier: (async () => "free") as any,
      call: async (_guildId, _action, data) => (sent.push(data), { status: 200, body: {} }),
    })
  await handler(false)(request, { ...base, action: "skip", data: { teamMember: false } })
  await handler(true)(request, { ...base, action: "skip" })
  assert.deepEqual(sent, [{ teamMember: true, actorId: base.discordId }, { actorId: base.discordId }])
})
