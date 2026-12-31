import assert from "node:assert/strict"
import test from "node:test"
import { createPresence } from "@/lib/bot-status"

const memory = () => {
  const kept = new Map<string, string>()
  return { kept, store: async () => ({ get: async (key: string) => kept.get(key) ?? null, set: async (key: string, value: string) => kept.set(key, value) }) }
}
const later = () => new Promise((done) => setImmediate(done))

test("a bot that is away does not vanish from every server", async () => {
  const { store } = memory()
  let clock = 0
  let answer: unknown = { guildIds: ["1", "2"] }
  const ask = createPresence({ status: async () => answer, store, now: () => clock })
  assert.deepEqual([...(await ask())!], ["1", "2"])
  await later()
  answer = null
  clock = 60_000
  assert.deepEqual([...(await ask())!], ["1", "2"])
  // The website itself was started again as well.
  assert.deepEqual([...(await createPresence({ status: async () => null, store, now: () => clock })())!], ["1", "2"])
})

test("while nobody knows, it says so instead of claiming the bot is missing", async () => {
  assert.equal(await createPresence({ status: async () => null, store: memory().store })(), null)
  assert.equal(await createPresence({ status: async () => null, store: async () => { throw new Error("away") } })(), null)
})

test("a server the bot has left is gone at the next answer", async () => {
  let clock = 0
  let ids = ["1", "2"]
  const ask = createPresence({ status: async () => ({ guildIds: ids }), store: memory().store, now: () => clock })
  await ask()
  ids = ["2"]
  clock = 31_000
  assert.deepEqual([...(await ask())!], ["2"])
})
