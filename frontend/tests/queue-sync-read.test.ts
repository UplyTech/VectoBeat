import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createQueueReadHandler, GET } from "@/app/api/queue-sync/route"
import type { QueueSnapshot } from "@/types/queue-sync"

const snapshot: QueueSnapshot = {
  guildId: "g1",
  nowPlaying: null,
  queue: [],
  paused: false,
  volume: 50,
  updatedAt: "2026-11-18T10:00:00.000Z",
}

const request = (query: string) => new NextRequest(new Request(`https://vectobeat.test/api/queue-sync?${query}`))

test("GET /api/queue-sync exists for the control panel's initial snapshot", () => {
  assert.equal(typeof GET, "function")
})

test("GET returns the snapshot for a user with access to the guild", async () => {
  const seen: Array<[string, string]> = []
  const handler = createQueueReadHandler({
    verifyAccess: async (_req, discordId, guildId) => {
      seen.push([discordId, guildId])
      return { ok: true, tier: "pro" } as Awaited<ReturnType<typeof import("@/lib/control-panel-auth").verifyControlPanelGuildAccess>>
    },
    loadSnapshot: async () => snapshot,
  })
  const res = await handler(request("guildId=g1&discordId=u1"))
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), snapshot)
  assert.deepEqual(seen, [["u1", "g1"]])
})

test("GET refuses without session or guild access and never loads the snapshot", async () => {
  let loads = 0
  for (const [status, code] of [
    [401, "unauthorized"],
    [403, "guild_not_accessible"],
  ] as const) {
    const handler = createQueueReadHandler({
      verifyAccess: async () => ({ ok: false, status, code }),
      loadSnapshot: async () => {
        loads += 1
        return snapshot
      },
    })
    const res = await handler(request("guildId=g1&discordId=u1"))
    assert.equal(res.status, status)
  }
  assert.equal(loads, 0)
})

test("GET needs guildId and discordId and answers 404 without data", async () => {
  const handler = createQueueReadHandler({
    verifyAccess: async () => ({ ok: true, tier: "pro" }) as never,
    loadSnapshot: async () => null,
  })
  assert.equal((await handler(request("guildId=g1"))).status, 400)
  assert.equal((await handler(request("guildId=g1&discordId=u1"))).status, 404)
})
