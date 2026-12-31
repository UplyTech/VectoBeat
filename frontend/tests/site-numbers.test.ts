import assert from "node:assert/strict"
import test from "node:test"
import { createSiteNumbers, NUMBERS_EVERY } from "../lib/site-numbers"

const value = (online = true) => ({ home: {}, stats: {}, online }) as never

test("the numbers are measured once an hour, however many people look", async () => {
  let clock = 1_000_000
  let measured = 0
  const numbers = createSiteNumbers({ measure: async () => (measured++, value()), now: () => clock })
  const [first, second] = await Promise.all([numbers.read(), numbers.read()])
  assert.equal(first, second)
  clock += NUMBERS_EVERY - 1
  assert.equal(await numbers.read(), first)
  assert.equal(measured, 1)
  clock += 1
  assert.equal((await numbers.read())?.measuredAt, clock)
  assert.equal(measured, 2)
})

test("a failed measurement keeps the last numbers and is not repeated for every visitor", async () => {
  let clock = 1_000_000
  let fail = true
  let measured = 0
  const numbers = createSiteNumbers({ measure: async () => { measured++; if (fail) throw new Error("away"); return value() }, now: () => clock })
  assert.equal(await numbers.read(), null)
  assert.equal(await numbers.read(), null)
  assert.equal(measured, 1)
  fail = false
  clock += 60_000
  const good = await numbers.read()
  assert.ok(good)
  fail = true
  clock += NUMBERS_EVERY
  assert.equal(await numbers.read(), good)
})
