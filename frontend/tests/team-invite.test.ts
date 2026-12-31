import test from "node:test"
import assert from "node:assert/strict"
import type { NextRequest } from "next/server"
import { createInviteHandlers } from "@/lib/team-invite"
import type { TeamMember } from "@/lib/panel-team"

const MIA = "123456789012345678"
const request = {} as NextRequest

const setup = (options: { manager?: boolean; signedIn?: boolean; guilds?: string[]; team?: TeamMember[] } = {}) => {
  let now = 1_000_000
  let invite: unknown = null
  let team = options.team ?? []
  const handlers = createInviteHandlers({
    now: () => now,
    verifyManager: (async () => (options.manager === false ? { ok: false, status: 403, code: "guild_not_accessible" } : { ok: true })) as any,
    verifyUser: (async () => ({ valid: options.signedIn !== false, user: { displayName: "Mia", guilds: (options.guilds ?? ["42"]).map((id) => ({ id })) } })) as any,
    readInvite: async () => invite as any,
    saveInvite: async (_guild, _by, next) => void (invite = next),
    readTeam: async () => team,
    saveTeam: async (_guild, _by, next) => void (team = next),
  })
  return { handlers, later: (hours: number) => (now += hours * 3_600_000), stored: () => invite, team: () => team }
}
const create = async (box: ReturnType<typeof setup>) => String((await box.handlers.create(request, { guildId: "42", discordId: "1" })).body.code)
const join = (box: ReturnType<typeof setup>, code: string) => box.handlers.join(request, { guildId: "42", discordId: MIA, code })

test("a link lets someone from the server into the team", async () => {
  const box = setup()
  const code = await create(box)
  assert.ok(code.length >= 20)
  assert.equal(JSON.stringify(box.stored()).includes(code), false, "only a hash is stored")
  assert.equal((await join(box, code)).status, 200)
  assert.deepEqual(box.team().map((entry) => [entry.discordId, entry.name]), [[MIA, "Mia"]])
  assert.equal((await join(box, code)).status, 200, "opening it twice is harmless")
  assert.equal(box.team().length, 1)
})

test("wrong, expired and replaced links do nothing", async () => {
  const box = setup()
  assert.deepEqual((await join(box, "x")).body, { error: "invite_over" })
  const first = await create(box)
  const second = await create(box)
  assert.deepEqual((await join(box, first)).body, { error: "invite_over" })
  box.later(25)
  assert.deepEqual((await join(box, second)).body, { error: "invite_over" })
  assert.equal(box.team().length, 0)
})

test("only managers create links, only signed-in people from the server use them", async () => {
  assert.equal((await setup({ manager: false }).handlers.create(request, { guildId: "42", discordId: "1" })).status, 403)
  for (const [options, error] of [[{ signedIn: false }, "unauthorized"], [{ guilds: ["7"] }, "not_a_member"]] as const) {
    const box = setup(options as any)
    assert.deepEqual((await join(box, await create(box))).body, { error })
  }
  const full = setup({ team: Array.from({ length: 25 }, (_, i) => ({ discordId: `1234567890123456${10 + i}`, name: "", addedAt: "" })) })
  assert.deepEqual((await join(full, await create(full))).body, { error: "team_full" })
})
