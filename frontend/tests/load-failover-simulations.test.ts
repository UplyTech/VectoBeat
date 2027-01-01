import test from "node:test"
import assert from "node:assert/strict"
import { createQueueStore } from "@/lib/queue-sync-store"
import { createConciergeHandlers } from "@/app/api/concierge/route"
import { buildRequest } from "./support/load-failover-simulations"

test("queue-sync survives multiple writers with recency wins", async () => {
  let persisted: any = null
  const store = createQueueStore({
    fetchTier: async () => "pro",
    load: async () => persisted,
    persist: async (snapshot, tier, expiresAt) => {
      persisted = { snapshot, tier, expiresAt }
    },
    purge: async () => {},
  })

  const older = store.setQueueSnapshot({
    guildId: "g1",
    queue: [],
    nowPlaying: null,
    paused: false,
    volume: null,
    metadata: null,
    reason: "bulk",
    updatedAt: "2023-01-01T00:00:00.000Z",
  })
  const newer = store.setQueueSnapshot({
    guildId: "g1",
    queue: [],
    nowPlaying: null,
    paused: false,
    volume: null,
    metadata: null,
    reason: "live",
    updatedAt: "2023-02-01T00:00:00.000Z",
  })

  await Promise.all([older, newer])
  assert(persisted)
  assert.equal(persisted.snapshot.reason, "live")
})

test("concierge handles concurrent creation attempts", async () => {
  let saved = 0
  const saveRequest = async (payload: any) => {
    saved += 1
    return { id: `req-${saved}`, ...payload } as any
  }
  const { POST } = createConciergeHandlers({
    verifyUser: async () => ({
      valid: true,
      token: "t",
      sessionHash: "h",
      user: {
        id: "u1",
        username: "tester",
        email: "test@example.com",
        displayName: "Tester",
        avatarUrl: null,
        createdAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
        phone: null,
        guilds: [],
      },
    }),
    fetchUserSubscriptions: async () => [
      {
        discordServerId: "g1",
        status: "active",
        tier: "enterprise",
        id: "s1",
        discordId: "u1",
        name: "Enterprise Plan",
        stripeCustomerId: "cus_1",
        pricePerMonth: 99,
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: new Date().toISOString(),
      },
    ],
    fetchGuildTier: async () => "enterprise",
    fetchUsage: async () => ({ remaining: 10, total: 10, used: 0 }),
    saveRequest,
    fetchSettings: async () => ({} as any),
    notify: async () => ({ delivered: true }),
  })

  const payload = {
    guildId: "g1",
    discordId: "u1",
    summary: "help",
  }
  const res1 = await POST(
    buildRequest("https://vectobeat.test/api/concierge", { method: "POST", body: JSON.stringify(payload) }),
  )
  assert.equal(res1.status, 200)
  const res2 = await POST(
    buildRequest("https://vectobeat.test/api/concierge", { method: "POST", body: JSON.stringify(payload) }),
  )
  assert.equal(res2.status, 200)
  assert.equal(saved, 2)
})
