import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { POST } from "@/app/api/bot-defaults-broadcast/route"
import { invalidateApiKeyCache } from "@/lib/api-keys"

const env = process.env as Record<string, string | undefined>
const KEY_VARS = ["SERVER_SETTINGS_API_KEY", "STATUS_API_PUSH_SECRET", "STATUS_API_EVENT_SECRET", "STATUS_API_KEY", "BOT_STATUS_API_KEY"]

const withKeys = async (keys: Record<string, string>, run: () => Promise<void>) => {
  const previous = Object.fromEntries(KEY_VARS.map((name) => [name, env[name]]))
  for (const name of KEY_VARS) delete env[name]
  Object.assign(env, keys)
  invalidateApiKeyCache()
  try {
    await run()
  } finally {
    for (const name of KEY_VARS) {
      if (previous[name] === undefined) delete env[name]
      else env[name] = previous[name]
    }
    invalidateApiKeyCache()
  }
}

const post = (token?: string) =>
  POST(
    new NextRequest(
      new Request("https://vectobeat.example/api/bot-defaults-broadcast", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({}),
      }),
    ),
  )

test("without any configured key every request is rejected", async () => {
  await withKeys({}, async () => {
    assert.equal((await post()).status, 401)
    assert.equal((await post("anything")).status, 401)
  })
})

test("with a key configured only that key gets past the check", async () => {
  await withKeys({ SERVER_SETTINGS_API_KEY: "settings-key-test" }, async () => {
    assert.equal((await post()).status, 401)
    assert.equal((await post("wrong")).status, 401)
    // Past the check the empty payload is refused as invalid, not as unauthorized.
    assert.equal((await post("settings-key-test")).status, 400)
  })
})

test("the status push key of the sender is accepted too", async () => {
  await withKeys({ STATUS_API_PUSH_SECRET: "push-key-test" }, async () => {
    assert.equal((await post("push-key-test")).status, 400)
  })
})

test("the bot's status API key is not accepted", async () => {
  await withKeys({ STATUS_API_KEY: "status-key-test", BOT_STATUS_API_KEY: "bot-status-key-test" }, async () => {
    assert.equal((await post("status-key-test")).status, 401)
    assert.equal((await post("bot-status-key-test")).status, 401)
  })
})
