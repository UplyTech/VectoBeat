import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createIntegrationAnalyticsHandler } from "@/app/api/integrations/analytics/route"
import type { AnalyticsOverview } from "@/lib/metrics"
import type { SubscriptionSummary } from "@/lib/db"

const analytics = {
  topPages: [{ path: "/account?token=abc", views: 3 }],
  referrerHosts: [],
  referrerPaths: [{ host: "example.com", path: "/r?session=xyz", views: 1 }],
  activeVoiceConnections: [
    { guildId: "own-1", guildName: "My Guild", channelId: "c1", channelName: "Lounge", listeners: 2 },
    { guildId: "foreign", guildName: "Foreign Guild", channelId: "c9", channelName: "Secret", listeners: 4 },
  ],
} as unknown as AnalyticsOverview

const subscription = (guildId: string, status: string, tier = "pro") =>
  ({ discordServerId: guildId, status, tier }) as unknown as SubscriptionSummary

const handler = (subs: SubscriptionSummary[]) =>
  createIntegrationAnalyticsHandler({
    verifyUser: async () => ({ valid: true, token: "t", sessionHash: "h", user: null }),
    fetchSubscriptions: async () => subs,
    loadAnalytics: async () => analytics,
  })

const call = (h: ReturnType<typeof handler>) =>
  h(new NextRequest(new Request("https://vectobeat.test/api/integrations/analytics?discordId=u1")))

test("only the caller's own guilds appear, paths come without query", async () => {
  const res = await call(handler([subscription("own-1", "active"), subscription("old", "canceled")]))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(
    body.analytics.activeVoiceConnections.map((entry: { guildId: string }) => entry.guildId),
    ["own-1"],
  )
  assert.deepEqual(body.analytics.voiceConnectionSummary, { channels: 2, listeners: 6 })
  const raw = JSON.stringify(body)
  for (const leaked of ["Foreign Guild", "Secret", "token=abc", "session=xyz"]) {
    assert.ok(!raw.includes(leaked), `response leaks ${leaked}`)
  }
})

test("an inactive subscription does not count as an own guild", async () => {
  const body = await (await call(handler([subscription("own-1", "canceled"), subscription("p", "active")]))).json()
  assert.deepEqual(body.analytics.activeVoiceConnections, [])
})

test("access rules stay unchanged: no session 401, no export plan 403", async () => {
  const noSession = createIntegrationAnalyticsHandler({
    verifyUser: async () => ({ valid: false, token: null, sessionHash: null, user: null }),
  })
  assert.equal((await call(noSession as ReturnType<typeof handler>)).status, 401)
  assert.equal((await call(handler([subscription("own-1", "active", "free")]))).status, 403)
})
