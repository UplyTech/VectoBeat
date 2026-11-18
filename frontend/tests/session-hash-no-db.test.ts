import test from "node:test"
import assert from "node:assert/strict"
import { sessionCheckWithoutDatabase, validateSessionHash } from "@/lib/db"

const withoutDatabase = async (nodeEnv: string, run: () => Promise<void>) => {
  const env = process.env as Record<string, string | undefined>
  const previous = { url: env.DATABASE_URL, nodeEnv: env.NODE_ENV }
  delete env.DATABASE_URL
  env.NODE_ENV = nodeEnv
  try {
    await run()
  } finally {
    if (previous.url !== undefined) env.DATABASE_URL = previous.url
    env.NODE_ENV = previous.nodeEnv
  }
}

test("a session is not valid without a database in production", async () => {
  await withoutDatabase("production", async () => {
    assert.equal(await validateSessionHash("u1", "any-hash"), false)
  })
})

test("a session is not valid without a database in test or other modes", async () => {
  await withoutDatabase("test", async () => {
    assert.equal(await validateSessionHash("u1", "any-hash"), false)
  })
})

test("only local development may skip the session check without a database", () => {
  assert.equal(sessionCheckWithoutDatabase({ NODE_ENV: "development" }), true)
  assert.equal(sessionCheckWithoutDatabase({ NODE_ENV: "production" }), false)
  assert.equal(sessionCheckWithoutDatabase({}), false)
})
