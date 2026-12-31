/** Every key of the website lies under vectobeat:, checked against a real Redis when TEST_REDIS_URL names one that may be emptied. */
import test from "node:test"
import assert from "node:assert/strict"
import { Redis } from "ioredis"
import { RateLimiterRedis } from "rate-limiter-flexible"
import { createMemoryStore, createRedisStore } from "@/lib/cancellation-rate-limit"
import { KEY_PREFIX, redisOptionsFromEnv } from "@/lib/redis-options"

const address = process.env.TEST_REDIS_URL

test("every connection has the prefix", () => {
  for (const env of [{ REDIS_HOST: "a" }, { REDIS_URL: "redis://a:6379/1" }]) assert.equal(redisOptionsFromEnv(env).options.keyPrefix, KEY_PREFIX)
})

test("keys, counters and channels stay below the prefix", { skip: address ? false : "TEST_REDIS_URL is not set" }, async () => {
  const { url, options } = redisOptionsFromEnv({ REDIS_URL: address })
  const [client, plain] = [new Redis(url!, { ...options, enableOfflineQueue: true }), new Redis(address!)]
  const ear = client.duplicate({ enableOfflineQueue: true, maxRetriesPerRequest: null })
  try {
    await plain.flushdb()
    await client.set("alarm:x", "1", "EX", 60, "NX")
    await client.hset("uplytech:notes", "a", "1")
    const limiter = new RateLimiterRedis({ storeClient: client, keyPrefix: "api_limit", points: 2, duration: 60 })
    await limiter.consume("somebody")
    await limiter.consume("somebody")
    await assert.rejects(limiter.consume("somebody"))
    const store = createRedisStore(client, createMemoryStore())
    assert.equal(await store.hit("ip:1", 1, 60_000, Date.now()), true)
    assert.equal(await store.hit("ip:1", 1, 60_000, Date.now()), false)
    const keys = await plain.keys("*")
    assert.equal(keys.length, 4)
    assert.ok(keys.every((key) => key.startsWith(KEY_PREFIX) && !key.startsWith(`${KEY_PREFIX}${KEY_PREFIX}`)), keys.join())

    const heard = new Promise((resolve) => ear.on("message", (channel, message) => resolve([channel, message])))
    await ear.subscribe(`${KEY_PREFIX}settings`)
    await client.publish(`${KEY_PREFIX}settings`, "7")
    assert.deepEqual(await heard, [`${KEY_PREFIX}settings`, "7"])
    await plain.flushdb()
  } finally {
    for (const open of [client, plain, ear]) open.disconnect()
  }
})
