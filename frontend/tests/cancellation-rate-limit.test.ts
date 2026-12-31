/**
 * Security review: abuse guards of the public cancellation button. Memory
 * store and a Redis stub; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createFakePrisma, type Row } from "./fake-prisma"
import {
  LIMITS,
  REDIS_PREFIX,
  allowClient,
  allowMailTo,
  allowSupportMail,
  createMemoryStore,
  createRedisStore,
  useCancellationStore,
} from "@/lib/cancellation-rate-limit"
import { rateLimitBucket, truncateIp } from "@/lib/ip-truncate"
import { parseCancellation, submitCancellation } from "@/lib/contract-cancellation"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch
// The Stripe SDK uses node:http(s), not fetch: block that too.
 
for (const mod of [require("node:https"), require("node:http")]) {
  mod.request = () => {
    throw new Error("network access is disabled in this test")
  }
}

const T0 = 1_800_000_000_000

test("IPv6 clients are counted per /64, IPv4 per address", () => {
  assert.equal(rateLimitBucket("2001:db8:1:2:aaaa::1"), "2001:db8:1:2::/64")
  assert.equal(rateLimitBucket("2001:db8:1:2:ffff:ffff:ffff:ffff"), "2001:db8:1:2::/64")
  assert.notEqual(rateLimitBucket("2001:db8:1:3::1"), rateLimitBucket("2001:db8:1:2::1"))
  assert.equal(rateLimitBucket("203.0.113.7"), "203.0.113.7")
  assert.equal(rateLimitBucket("::ffff:203.0.113.7"), "203.0.113.7")
  assert.equal(rateLimitBucket("nonsense"), "unknown")
  // The storage rule is unchanged.
  assert.equal(truncateIp("2001:db8:abcd:12::1"), "2001:db8:abcd::/48")
})

test("5 declarations per client in 10 minutes; rotating inside one /64 does not help", async () => {
  useCancellationStore(createMemoryStore())
  for (let i = 0; i < LIMITS.client.limit; i += 1) {
    assert.equal(await allowClient(`2001:db8:1:2::${i + 1}`, T0 + i), true)
  }
  assert.equal(await allowClient("2001:db8:1:2::99", T0 + 10), false)
  assert.equal(await allowClient("2001:db8:1:3::1", T0 + 10), true)
  assert.equal(await allowClient("2001:db8:1:2::99", T0 + LIMITS.client.windowMs + 10), true)
  useCancellationStore(null)
})

test("a flood of new keys does not reset a block (no clear-all)", async () => {
  const store = createMemoryStore(50)
  for (let i = 0; i < 5; i += 1) assert.equal(await store.hit("blocked", 5, 600_000, T0 + i), true)
  assert.equal(await store.hit("blocked", 5, 600_000, T0 + 6), false)
  for (let i = 0; i < 500; i += 1) await store.hit(`flood-${i}`, 5, 600_000, T0 + 10 + i)
  assert.ok(store.size() <= 50)
  assert.equal(await store.hit("blocked", 5, 600_000, T0 + 600), false, "still blocked")
})

test("when only blocked keys are left, new keys are refused (fail closed)", async () => {
  const store = createMemoryStore(3)
  for (const key of ["a", "b", "c"]) {
    assert.equal(await store.hit(key, 1, 600_000, T0), true)
    assert.equal(await store.hit(key, 1, 600_000, T0 + 1), false)
  }
  assert.equal(await store.hit("d", 1, 600_000, T0 + 2), false)
  // After the window the old blocks expire and make room.
  assert.equal(await store.hit("d", 1, 600_000, T0 + 600_001), true)
})

test("mails are capped per recipient and per pool; support copies have their own pool (N1)", async () => {
  useCancellationStore(createMemoryStore())
  for (let i = 0; i < LIMITS.recipient.limit; i += 1) assert.equal(await allowMailTo("Erika@Example.test", T0 + i), true)
  assert.equal(await allowMailTo("erika@example.test", T0 + 10), false, "same address, other case")
  for (let i = 0; i < LIMITS.support.limit; i += 1) assert.equal(await allowSupportMail(T0 + 20 + i), true)
  assert.equal(await allowSupportMail(T0 + 90), false, "support pool full")
  let allowed = LIMITS.recipient.limit
  for (let i = 0; allowed < LIMITS.global.limit; i += 1) {
    if (await allowMailTo(`user${i}@example.test`, T0 + 100 + i)) allowed += 1
  }
  assert.equal(await allowMailTo("fresh@example.test", T0 + 1000), false, "global cap reached")
  assert.equal(await allowMailTo("other@example.invalid", T0 + 1000, { known: false }), true, "unknown pool untouched")
  assert.equal(await allowMailTo("fresh@example.test", T0 + LIMITS.global.windowMs + 1000), true)
  useCancellationStore(null)
})

test("a capped recipient gets the page confirmation, the declaration is still stored", async () => {
  useCancellationStore(createMemoryStore())
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "erika@example.test" }],
  }
  const sent: string[] = []
  const send = async (mail: { to: string }) => {
    sent.push(mail.to)
    return { delivered: true }
  }
  const parsed = parseCancellation({ name: "E", email: "erika@example.test", contract: "Pro", kind: "ordinary", language: "de" })
  assert.ok(parsed.ok)
  const channels: string[] = []
  for (let i = 0; i < LIMITS.recipient.limit + 1; i += 1) {
    const { record, delivery } = await submitCancellation(parsed.data, { db: createFakePrisma(tables), send })
    await delivery
    channels.push(record.channel ?? "")
  }
  assert.deepEqual(channels, ["email", "email", "email", "page_limit"])
  assert.equal(tables.contractCancellation.length, 4)
  assert.equal(sent.filter((to) => to === "erika@example.test").length, 3)
  useCancellationStore(null)
})

test("Redis store: prefixed fixed window, memory fallback on error", async () => {
  const calls: string[] = []
  const counts = new Map<string, number>()
  const client = {
    incr: async (key: string) => {
      calls.push(key)
      const next = (counts.get(key) ?? 0) + 1
      counts.set(key, next)
      return next
    },
    pexpire: async (key: string, ms: number) => calls.push(`expire ${key} ${ms}`),
  }
  const store = createRedisStore(client, createMemoryStore())
  assert.equal(await store.hit("ip:1.2.3.4", 2, 1000, T0), true)
  assert.equal(await store.hit("ip:1.2.3.4", 2, 1000, T0 + 1), true)
  assert.equal(await store.hit("ip:1.2.3.4", 2, 1000, T0 + 2), false)
  assert.ok(calls[0].startsWith(`${REDIS_PREFIX}ip:1.2.3.4:`))
  // The connection puts vectobeat: before it, see tests/redis.test.ts.
  assert.match(calls[1], /^expire cancel:ip:1\.2\.3\.4:\d+ 1000$/)
  const broken = createRedisStore(
    { incr: async () => { throw new Error("down") }, pexpire: async () => 0 },
    createMemoryStore(),
  )
  assert.equal(await broken.hit("k", 1, 1000, T0), true)
  assert.equal(await broken.hit("k", 1, 1000, T0 + 1), false, "memory fallback still limits")
})

test("the route uses the shared limiter, the old clear-all map is gone", () => {
  const root = path.join(__dirname, "..")
  const route = fs.readFileSync(path.join(root, "app", "api", "contract-cancellation", "route.ts"), "utf8")
  assert.match(route, /await allowClient\(resolveRateLimitIp\(request\.headers\)\)/)
  const lib = fs.readFileSync(path.join(root, "lib", "contract-cancellation.ts"), "utf8")
  assert.doesNotMatch(lib, /attempts\.clear\(\)/)
})

test("security review F2: a client over its limit is still accepted, only without mail", async () => {
  useCancellationStore(createMemoryStore())
  const route = fs.readFileSync(path.join(__dirname, "..", "app", "api", "contract-cancellation", "route.ts"), "utf8")
  assert.doesNotMatch(route, /status: 429/)
  assert.match(route, /submitCancellation\(parsed\.data, \{ clientAllowed \}\)/)
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "erika@example.test" }],
  }
  const sent: string[] = []
  const parsed = parseCancellation({ name: "E", email: "erika@example.test", contract: "Pro", kind: "ordinary", language: "de" })
  assert.ok(parsed.ok)
  const { record, delivery } = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    clientAllowed: false,
    send: async (mail) => {
      sent.push(mail.to)
      return { delivered: true }
    },
  })
  await delivery
  assert.equal(tables.contractCancellation.length, 1)
  assert.equal(record.channel, "page_limit")
  assert.ok(!sent.includes("erika@example.test"))
  useCancellationStore(null)
})

test("review N7c: Redis options honour REDIS_DB and REDIS_CA_PATH like the bot", async () => {
  const { redisOptionsFromEnv } = await import("@/lib/redis-options")
  const read = (file: string) => `CA from ${file}`
  const plain = redisOptionsFromEnv({ REDIS_HOST: "redis", REDIS_PORT: "6380", REDIS_PASSWORD: "x", REDIS_DB: "3" }, read)
  assert.equal(plain.url, null)
  assert.equal((plain.options as Record<string, unknown>).db, 3)
  assert.equal((plain.options as Record<string, unknown>).port, 6380)
  assert.equal((plain.options as Record<string, unknown>).tls, undefined)
  assert.equal((plain.options as Record<string, unknown>).username, undefined)
  const user = redisOptionsFromEnv({ REDIS_HOST: "redis", REDIS_USERNAME: "vectobeat", REDIS_PASSWORD: "x" }, read)
  assert.equal((user.options as Record<string, unknown>).username, "vectobeat")
  const tls = redisOptionsFromEnv({ REDIS_HOST: "redis", REDIS_CA_PATH: "/certs/ca.pem" }, read)
  assert.deepEqual((tls.options as Record<string, unknown>).tls, { ca: "CA from /certs/ca.pem", servername: "redis" })
  assert.equal((tls.options as Record<string, unknown>).db, undefined)
  const url = redisOptionsFromEnv({ REDIS_URL: "rediss://user@host:6379/5", REDIS_DB: "2" }, read)
  assert.equal(url.url, "rediss://user@host:6379/5")
  assert.equal((url.options as Record<string, unknown>).db, undefined, "the URL path wins")
  const urlNoDb = redisOptionsFromEnv({ REDIS_URL: "redis://host:6379", REDIS_DB: "2" }, read)
  assert.equal((urlNoDb.options as Record<string, unknown>).db, 2)
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "cancellation-rate-limit.ts"), "utf8")
  assert.doesNotMatch(source, /on\("error", \(\) => \{\}\)/, "connection errors are not swallowed")
})
