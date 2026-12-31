/** Rights on a server come from Discord. A lost right must not live on in the profile, and an outage must not lock everybody out. */
import test from "node:test"
import assert from "node:assert/strict"
import { maySetUp, readGuilds, withCurrentGuilds, type DiscordGuild } from "@/lib/guild-rights"
import type { StoredUserProfile } from "@/lib/db"

const NOW = Date.UTC(2026, 11, 31, 12)
const MINUTE = 60_000
let count = 0
const person = (minutesOld: number | null): StoredUserProfile => ({
  id: `person-${count++}`, username: "mila", displayName: null, email: null, phone: null, avatarUrl: null, createdAt: null, lastSeen: null,
  guilds: [{ id: "1", name: "Lounge", hasBot: true, isAdmin: true }],
  guildsAt: minutesOld === null ? null : new Date(NOW - minutesOld * MINUTE).toISOString(),
})
const setup = (answer: DiscordGuild[] | "refused" | null) => {
  const seen = { asked: 0, saved: [] as DiscordGuild[][] }
  return { seen, deps: { now: () => NOW, ask: async () => (seen.asked++, answer), save: async (_id: string, guilds: DiscordGuild[]) => void seen.saved.push(guilds) } }
}
const guild = (id: string, permissions: string): DiscordGuild => readGuilds([{ id, name: id, permissions }])[0]

test("only owners, administrators and people with Manage Server may set the bot up", () => {
  assert.equal(maySetUp("8"), true)
  assert.equal(maySetUp("32"), true)
  assert.equal(maySetUp("3072"), false)
  // All rights there will ever be: too long for a number, whose last digits would be lost.
  assert.equal(maySetUp((2n ** 70n - 1n).toString()), true)
  assert.equal(maySetUp((2n ** 70n - 1n - 0x28n).toString()), false)
  for (const strange of [undefined, null, 8, "", "-8", "8; DROP"]) assert.equal(maySetUp(strange), false)
  assert.deepEqual(readGuilds([{ id: "1", name: "A", owner: true, permissions: "0" }, { id: 2, name: "B" }, null]).map((own) => [own.id, own.isAdmin]), [["1", true]])
  assert.deepEqual(readGuilds("nonsense"), [])
})

test("a fresh list is used as it is, an old one is asked for again and kept", async () => {
  const fresh = setup([])
  assert.equal((await withCurrentGuilds(person(4), "t", fresh.deps))?.guilds[0].isAdmin, true)
  assert.equal(fresh.seen.asked, 0)

  const old = setup([guild("1", "1024"), guild("2", "32")])
  const now = await withCurrentGuilds(person(6), "t", old.deps)
  assert.deepEqual(now?.guilds.map((own) => [own.id, own.isAdmin, own.hasBot]), [["1", false, true], ["2", true, false]])
  assert.equal(old.seen.saved.length, 1)
  assert.equal(now?.guildsAt, new Date(NOW).toISOString())
})

test("many requests at once ask Discord once", async () => {
  const { seen, deps } = setup([guild("1", "8")])
  const mila = person(null)
  await Promise.all(Array.from({ length: 8 }, () => withCurrentGuilds(mila, "t", deps)))
  assert.equal(seen.asked, 1)
})

test("while Discord is away the last answer counts for a day, then nobody manages anything", async () => {
  const { seen, deps } = setup(null)
  const mila = person(60)
  assert.equal((await withCurrentGuilds(mila, "t", deps))?.guilds[0].isAdmin, true)
  assert.equal((await withCurrentGuilds(mila, "t", deps))?.guilds[0].isAdmin, true)
  assert.equal(seen.asked, 1, "a failed question is not repeated at once")
  assert.equal((await withCurrentGuilds(person(25 * 60), "t", deps))?.guilds[0].isAdmin, false)
  assert.equal((await withCurrentGuilds(person(null), "t", deps))?.guilds[0].isAdmin, false)
})

test("a sign-in that Discord no longer accepts ends here as well", async () => {
  assert.equal(await withCurrentGuilds(person(10), "t", setup("refused").deps), null)
})
