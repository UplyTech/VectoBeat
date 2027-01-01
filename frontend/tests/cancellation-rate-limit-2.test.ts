import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { createMemoryStore, useCancellationStore } from "@/lib/cancellation-rate-limit"
import { parseCancellation, submitCancellation } from "@/lib/contract-cancellation"
import { sourceOf } from "./sources"
import "./support/cancellation-rate-limit"

test("security review F2: a client over its limit is still accepted, only without mail", async () => {
  useCancellationStore(createMemoryStore())
  const route = sourceOf("app", "api", "contract-cancellation", "route.ts")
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
  const source = sourceOf("lib", "cancellation-rate-limit.ts")
  assert.doesNotMatch(source, /on\("error", \(\) => \{\}\)/, "connection errors are not swallowed")
})
