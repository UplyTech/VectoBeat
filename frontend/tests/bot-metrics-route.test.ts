import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { LIVE_STATUS_CACHE_MS, createBotMetricsHandlers } from "@/app/api/bot/metrics/route"

test("GET /api/bot/metrics reuses the live status within the cache window", async () => {
  let pulls = 0
  let clock = 1_000
  const { GET } = createBotMetricsHandlers({
    fetchHistory: async () => [],
    fetchLiveStatus: async () => {
      pulls += 1
      return { guildCount: pulls }
    },
    now: () => clock,
  })
  const request = () => new NextRequest(new Request("https://vectobeat.test/api/bot/metrics"))

  await Promise.all([GET(request()), GET(request()), GET(request())])
  assert.equal(pulls, 1, "concurrent requests share one pull")

  clock += LIVE_STATUS_CACHE_MS - 1
  const cached = await (await GET(request())).json()
  assert.equal(pulls, 1)
  assert.equal(cached.snapshot.guildCount, 1)

  clock += 2
  const fresh = await (await GET(request())).json()
  assert.equal(pulls, 2)
  assert.equal(fresh.snapshot.guildCount, 2)
})

test("a failed live pull is cached too and falls back to the stored snapshot", async () => {
  let pulls = 0
  const { GET } = createBotMetricsHandlers({
    fetchHistory: async () => [],
    fetchLiveStatus: async () => {
      pulls += 1
      throw new Error("bot down")
    },
    now: () => 0,
  })
  const request = () => new NextRequest(new Request("https://vectobeat.test/api/bot/metrics"))
  await GET(request())
  const body = await (await GET(request())).json()
  assert.equal(pulls, 1)
  assert.equal(body.snapshot, null)
})

const buildRequest = (url: string, token?: string) =>
  new NextRequest(new Request(url, { headers: token ? { authorization: `Bearer ${token}` } : {} }))

const liveStatus = {
  guildCount: 2,
  guilds: [
    { id: "111", name: "Private Guild", memberCount: 42, icon: "https://cdn.example/icon.png" },
    { id: "222", name: "Other Guild", memberCount: 7, icon: null },
  ],
  playersDetail: [{ guildId: "111", isPlaying: true, track: "secret" }],
  players: 1,
  activePlayers: 1,
  listeners: 3,
  voiceConnections: 1,
  totalStreams: 99,
  uptimePercent: 99.5,
  latency: 41.2,
  shardsOnline: 1,
  shardsTotal: 1,
  incidents24h: 0,
  commands24h: 12,
  status: "online",
}

const NUMERIC_FIELDS = [
  "guildCount",
  "activeListeners",
  "totalStreams",
  "uptimePercent",
  "avgResponseMs",
  "voiceConnections",
  "incidents24h",
  "commands24h",
  "shardsOnline",
  "shardsTotal",
]

const baseDeps = {
  fetchHistory: async () => [],
  fetchLiveStatus: async () => liveStatus,
}

test("GET /api/bot/metrics without a session returns only numeric snapshot fields", async () => {
  const { GET } = createBotMetricsHandlers({
    ...baseDeps,
    verifyUser: async () => {
      throw new Error("must not verify without discordId")
    },
  })
  const res = await GET(buildRequest("https://vectobeat.test/api/bot/metrics"))
  assert.equal(res.status, 200)
  const body = await res.json()
  const keys = Object.keys(body.snapshot).sort()
  assert.deepEqual(keys, [...NUMERIC_FIELDS, "recordedAt"].sort())
  assert.equal(body.snapshot.guildCount, 2)
  assert.equal(body.snapshot.avgResponseMs, 41.2)
  assert.equal(body.snapshot.activeListeners, 1)
  const raw = JSON.stringify(body)
  assert.ok(!raw.includes("Private Guild"))
  assert.ok(!raw.includes("111"))
  assert.ok(!raw.includes("secret"))
})

test("GET /api/bot/metrics with an invalid session gets the public view", async () => {
  const { GET } = createBotMetricsHandlers({
    ...baseDeps,
    verifyUser: async () => ({ valid: false, token: null, sessionHash: null, user: null }),
    fetchRole: async () => "admin",
  })
  const res = await GET(buildRequest("https://vectobeat.test/api/bot/metrics?discordId=u1", "forged"))
  const body = await res.json()
  assert.equal(body.snapshot.guilds, undefined)
  assert.equal(body.snapshot.playersDetail, undefined)
  assert.equal(body.snapshot.guildCount, 2)
})

test("GET /api/bot/metrics for a signed-in non-admin stays on the public view", async () => {
  const { GET } = createBotMetricsHandlers({
    ...baseDeps,
    verifyUser: async () => ({ valid: true, token: "t", sessionHash: "h", user: null }),
    fetchRole: async () => "member",
  })
  const res = await GET(buildRequest("https://vectobeat.test/api/bot/metrics?discordId=u1", "t"))
  const body = await res.json()
  assert.equal(body.snapshot.guilds, undefined)
})

test("GET /api/bot/metrics for an admin keeps the live detail", async () => {
  const { GET } = createBotMetricsHandlers({
    ...baseDeps,
    verifyUser: async () => ({ valid: true, token: "t", sessionHash: "h", user: null }),
    fetchRole: async () => "admin",
  })
  const res = await GET(buildRequest("https://vectobeat.test/api/bot/metrics?discordId=u1", "t"))
  const body = await res.json()
  assert.equal(body.snapshot.guilds.length, 2)
  assert.equal(body.snapshot.status, "online")
})

test("GET /api/bot/metrics falls back to the stored snapshot when the bot is unreachable", async () => {
  const stored = {
    recordedAt: new Date().toISOString(),
    guildCount: 5,
    activeListeners: 1,
    totalStreams: 3,
    uptimePercent: 98,
    avgResponseMs: 50,
    voiceConnections: 1,
    incidents24h: 0,
    commands24h: 4,
    shardsOnline: 1,
    shardsTotal: 1,
  }
  const { GET } = createBotMetricsHandlers({
    fetchHistory: async () => [stored],
    fetchLiveStatus: async () => null,
  })
  const res = await GET(buildRequest("https://vectobeat.test/api/bot/metrics"))
  const body = await res.json()
  assert.deepEqual(body.snapshot, stored)
  assert.equal(body.history.length, 1)
})
