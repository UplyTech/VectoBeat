import test from "node:test"
import assert from "node:assert/strict"
import type { NextApiRequest, NextApiResponse } from "next"
import handler from "@/pages/api/queue-broadcast"
import { invalidateApiKeyCache } from "@/lib/api-keys"
import { emitQueueUpdate } from "@/lib/server-settings-sync"

const call = async (authorization?: string) => {
  let statusCode = 0
  const res = {
    setHeader: () => res,
    status: (code: number) => {
      statusCode = code
      return res
    },
    json: () => res,
  } as unknown as NextApiResponse
  await handler({ method: "POST", headers: authorization ? { authorization } : {}, body: {} } as unknown as NextApiRequest, res)
  return statusCode
}

test("a site that only has the key for the queue still passes changes on", async () => {
  process.env.QUEUE_SYNC_API_KEY = "queue-key-test"
  invalidateApiKeyCache()
  const realFetch = globalThis.fetch
  let sent = ""
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent = new Headers(init.headers).get("authorization") ?? ""
    return Response.json({ ok: true })
  }) as typeof fetch
  try {
    assert.equal(await emitQueueUpdate({ guildId: "1", nowPlaying: null, queue: [], paused: false, volume: 1, updatedAt: "" }), true)
    assert.equal(sent, "Bearer queue-key-test")
    // Past the check the empty body is refused.
    assert.equal(await call(sent), 400)
    assert.equal(await call("Bearer wrong"), 401)
    assert.equal(await call(), 401)
  } finally {
    globalThis.fetch = realFetch
    delete process.env.QUEUE_SYNC_API_KEY
    invalidateApiKeyCache()
  }
})
