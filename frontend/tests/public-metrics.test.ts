import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { stripQuery, toPublicAnalytics, toPublicCombined, type AnalyticsOverview, type HomeMetrics } from "@/lib/metrics"
import { createMetricsHandlers } from "@/app/api/metrics/route"

const voice = [
  { guildId: "111", guildName: "Private Guild", channelId: "c1", channelName: "Secret Lounge", listeners: 3 },
  { guildId: "222", guildName: "Other", channelId: "c2", channelName: "General", listeners: 2 },
]

const analytics = {
  summaryCards: [],
  userGrowthData: [],
  streamsData: [],
  sourceDistribution: [],
  geoDistribution: [],
  topPages: [
    { path: "/account?token=abc", views: 4 },
    { path: "/account", views: 1 },
    { path: "/pricing#plans", views: 2 },
  ],
  referrerPaths: [{ host: "example.com", path: "/r?session=xyz", views: 3 }],
  botSummary: [],
  botHistory: [],
  activeVoiceConnections: voice,
  performanceMetrics: [],
  engagementMetrics: [],
  pageViews24h: 0,
  uniqueVisitors24h: 0,
  forumStats: {} as AnalyticsOverview["forumStats"],
  forumEvents: [{ id: "e1", action: "thread_created", entityType: "thread", entityId: "t1", actorId: "800", actorName: "Forum Person", actorRole: "member", categorySlug: null, threadId: "t1", metadata: null, createdAt: "" }],
  referrerHosts: [{ host: "example.com", views: 3 }],
  updatedAt: new Date().toISOString(),
} as AnalyticsOverview

const home = { stats: [], totals: {}, updatedAt: "", activeVoiceConnections: voice } as unknown as HomeMetrics

const buildRequest = (url: string) => new NextRequest(new Request(url, { headers: { authorization: "Bearer t" } }))

test("stripQuery drops query and fragment", () => {
  assert.equal(stripQuery("/a?b=1"), "/a")
  assert.equal(stripQuery("/a#x"), "/a")
  assert.equal(stripQuery("?only"), "/")
})

test("public analytics carries voice counts only and paths without query", () => {
  const result = toPublicAnalytics(analytics)
  assert.deepEqual(result.activeVoiceConnections, [])
  assert.deepEqual(result.voiceConnectionSummary, { channels: 2, listeners: 5 })
  assert.deepEqual(result.topPages, [
    { path: "/account", views: 5 },
    { path: "/pricing", views: 2 },
  ])
  assert.deepEqual([result.referrerPaths, result.referrerHosts, result.forumEvents], [[], [], []])
  const raw = JSON.stringify(result)
  for (const secret of ["Private Guild", "Secret Lounge", "111", "token=abc", "session=xyz", "Forum Person", "example.com"]) {
    assert.ok(!raw.includes(secret), `public payload leaks ${secret}`)
  }
})

test("socket payload (combined) is public too", () => {
  const raw = JSON.stringify(toPublicCombined({ home, analytics }))
  assert.ok(!raw.includes("Private Guild"))
  assert.ok(!raw.includes("token=abc"))
})

const handlers = (isAdmin: boolean) =>
  createMetricsHandlers({
    verifyUser: async () =>
      isAdmin
        ? { valid: true, token: "t", sessionHash: "h", user: null }
        : { valid: false, token: null, sessionHash: null, user: null },
    fetchRole: async () => "admin",
    loadHome: async () => home,
    loadAnalytics: async () => analytics,
    loadAll: async () => ({ home, analytics }),
  })

for (const scope of ["analytics", "home", ""]) {
  test(`GET /api/metrics?scope=${scope || "(all)"} hides details from anonymous callers`, async () => {
    const res = await handlers(false).GET(buildRequest(`https://vectobeat.test/api/metrics?scope=${scope}&discordId=u1`))
    const raw = JSON.stringify(await res.json())
    assert.ok(!raw.includes("Private Guild"))
    assert.ok(!raw.includes("token=abc"))
  })
}

test("GET /api/metrics keeps the details for a verified admin", async () => {
  const res = await handlers(true).GET(buildRequest("https://vectobeat.test/api/metrics?scope=analytics&discordId=u1"))
  const body = await res.json()
  assert.equal(body.activeVoiceConnections.length, 2)
})
