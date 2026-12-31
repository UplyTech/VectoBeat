import assert from "node:assert/strict"
import test from "node:test"
import { changed, remembered } from "../lib/site-cache"

test("without a store the value is simply read, also when it is empty", async () => {
  let reads = 0
  const load = remembered("blog", "test", async (slug: string) => (reads++, slug === "none" ? null : slug))
  assert.equal(await load("a"), "a")
  assert.equal(await load("none"), null)
  assert.equal(reads, 2)
  assert.doesNotThrow(() => changed("blog", "forum"))
})

test("a failing read stays a failure", async () => {
  const load = remembered("numbers", "broken", async () => Promise.reject(new Error("away")))
  await assert.rejects(load(), /away/)
})
