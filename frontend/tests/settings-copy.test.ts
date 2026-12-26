import test from "node:test"
import assert from "node:assert/strict"
import type { NextRequest } from "next/server"
import { NextRequest as Request_ } from "next/server"
import { createServerSettingsHandlers } from "@/app/api/control-panel/server-settings/route"
import { changedSettings } from "@/lib/settings-changes"
import { createCopyHandler } from "@/lib/settings-copy"
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"
import type { TeamMember } from "@/lib/panel-team"

const request = {} as NextRequest
const settings = (given: Partial<ServerFeatureSettings>) => ({ ...defaultServerFeatureSettings, ...given })
const person = (discordId: string): TeamMember => ({ discordId, name: discordId, addedAt: "" })

const setup = (options: { foreign?: string[]; tiers?: Record<string, string>; teams?: Record<string, TeamMember[]> } = {}) => {
  const store: Record<string, ServerFeatureSettings> = {
    a: settings({ playbackQuality: "hires", sourceAccessLevel: "unlimited", skipMode: "vote", songsPerPerson: 3, webhookSecret: "secret", customDomain: "a.example" }),
    b: settings({ brandingAccentColor: "#112233" }),
    c: settings({}),
  }
  const teams: Record<string, TeamMember[]> = options.teams ?? { a: [person("1"), person("2")], b: [person("2"), person("3")], c: [] }
  const tiers = options.tiers ?? { a: "pro", b: "starter", c: "free" }
  const handler = createCopyHandler({
    verifyManager: (async (_r: unknown, _d: string, guildId: string) => (options.foreign?.includes(guildId) ? { ok: false, status: 403, code: "guild_not_accessible" } : { ok: true, tier: tiers[guildId] })) as any,
    fetchTier: (async (guildId: string) => tiers[guildId]) as any,
    readSettings: async (guildId) => store[guildId],
    saveSettings: async (guildId, _by, next) => (store[guildId] = next as ServerFeatureSettings),
    readTeam: async (guildId) => teams[guildId],
    saveTeam: async (guildId, _by, next) => void (teams[guildId] = next),
    announce: async () => undefined,
    log: async () => undefined,
  })
  return { store, teams, copy: (body: Record<string, unknown>) => handler(request, { discordId: "1", from: "a", to: ["b"], ...body }) }
}

test("the preview lists what changes and writes nothing", async () => {
  const { copy, store } = setup()
  const answer = await copy({ parts: ["sound", "rights"], preview: true })
  assert.deepEqual(answer.body.servers, [
    { id: "b", changes: [
      { key: "sourceAccessLevel", from: "core", to: "extended", limited: true },
      { key: "playbackQuality", from: "standard", to: "standard", limited: true },
      { key: "skipMode", from: "auto", to: "vote" },
      { key: "songsPerPerson", from: 0, to: 3 },
    ], team: 0 },
  ])
  assert.equal(store.b.skipMode, "auto")
})

test("only the chosen parts are copied, within the plan of each server", async () => {
  const { copy, store } = setup()
  await copy({ parts: ["sound"], to: ["b", "c"] })
  assert.deepEqual([store.b.sourceAccessLevel, store.c.sourceAccessLevel], ["extended", "core"])
  assert.equal(store.b.skipMode, "auto")
  assert.equal(store.b.brandingAccentColor, "#112233")
  assert.deepEqual([store.b.webhookSecret, store.b.customDomain], ["", ""], "secrets and domains stay where they are")
})

test("the answer carries what is needed to go back", async () => {
  const { copy } = setup()
  const { body } = await copy({ parts: ["rights"] })
  assert.deepEqual((body.servers as any)[0].before, { skipMode: "auto", songsPerPerson: 0 })
})

test("one server without access stops everything", async () => {
  const { copy, store } = setup({ foreign: ["c"] })
  assert.equal((await copy({ parts: ["rights"], to: ["b", "c"] })).status, 403)
  assert.equal(store.b.skipMode, "auto")
  assert.equal((await setup({ foreign: ["a"] }).copy({ parts: ["rights"] })).status, 403)
  for (const body of [{ parts: [] }, { parts: ["everything"] }, { parts: ["rights"], to: ["a"] }, { parts: ["rights"], to: [] }]) assert.equal((await copy(body)).status, 400)
})

test("the team is added to other servers, nobody is removed", async () => {
  const { copy, teams } = setup()
  const preview = await copy({ parts: ["team"], preview: true })
  assert.equal((preview.body.servers as any)[0].team, 1)
  assert.equal(teams.b.length, 2)
  await copy({ parts: ["team"], to: ["b", "c"] })
  assert.deepEqual(teams.b.map((entry) => entry.discordId), ["2", "3", "1"])
  assert.deepEqual(teams.c.map((entry) => entry.discordId), ["1", "2"])
})

test("a list of changes never contains secrets or keys", () => {
  const changes = changedSettings(settings({}), settings({ skipMode: "dj", webhookSecret: "abc", apiTokens: [{ hash: "x" }] as any }))
  assert.deepEqual(changes, [{ key: "skipMode", from: "auto", to: "dj" }, { key: "webhookSecret" }])
})

test("every saved setting is logged with the person", async () => {
  const logged: any[] = []
  const { PUT } = createServerSettingsHandlers({
    verifyAccess: (async () => ({ ok: true, tier: "free", user: { displayName: "Mia" } })) as any,
    readSettings: async () => settings({}),
    saveSettings: async (_guild, _by, next) => next as ServerFeatureSettings,
    log: async (entry) => void logged.push(entry),
  })
  const put = (changes: object) => PUT(new Request_("https://vectobeat.test/api", { method: "PUT", body: JSON.stringify({ guildId: "42", discordId: "7", settings: changes }) }))
  assert.equal((await put({ skipMode: "dj" })).status, 200)
  await put({ skipMode: "auto" })
  assert.equal(logged.length, 1, "nothing changed, nothing logged")
  assert.deepEqual([logged[0].action, logged[0].metadata], ["settings_changed", { actorId: "7", actorName: "Mia", changes: [{ key: "skipMode", from: "auto", to: "dj" }] }])
})
