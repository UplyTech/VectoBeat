import test from "node:test"
import assert from "node:assert/strict"
import { forVisitors, readPages, readSamples, readVisits, timeTicks, valueTicks } from "@/components/stats/data"
import type { AnalyticsOverview } from "@/lib/metrics"

test("pages get their menu name, private and legal ones are left out", () => {
  const pages = readPages([
    { path: "/control-panel/admin", views: 90 },
    { path: "/account", views: 50 },
    { path: "/privacy", views: 40 },
    { path: "/blog/a-post", views: 5 },
    { path: "/blog", views: 4 },
    { path: "/use-cases/gaming", views: 3 },
    { path: "/", views: 20 },
    { path: "/unknown", views: 9 },
  ])
  assert.deepEqual(pages.map((page) => [page.label.en, page.views]), [["Start page", 20], ["Blog", 9], ["Gaming servers", 3]])
})

test("days without a visit are filled, also across the turn of the year", () => {
  const days = readVisits([{ label: "Dec 30", views: 4, visitors: 2 }, { label: "Jan 02", views: 3, visitors: 1 }], "day", "2027-01-02T10:00:00Z")
  assert.deepEqual(days.map((day) => [day.date, day.views]), [["2026-12-30", 4], ["2026-12-31", 0], ["2027-01-01", 0], ["2027-01-02", 3]])
  const months = readVisits([{ label: "Nov 2026", views: 1, visitors: 0 }, { label: "Jan 2027", views: 2, visitors: 0 }], "month", "2027-01-02T10:00:00Z")
  assert.deepEqual(months.map((month) => month.date), ["2026-11-01", "2026-12-01", "2027-01-01"])
})

test("a measure that was never above zero is not offered", () => {
  const history = [0, 1, 2, 3].map((minute) => ({ recordedAt: `2026-12-26T12:0${minute}:00Z`, guildCount: 2, activeListeners: 0, totalStreams: 0, avgResponseMs: minute ? 40 : 0 }))
  assert.equal(readSamples(history, "music").length, 0)
  assert.equal(readSamples(history, "servers").length, 4)
  assert.equal(readSamples(history, "response").length, 3)
})

test("time ticks are round and few", () => {
  const at = (time: string) => Date.parse(`2026-12-26T${time}Z`)
  assert.deepEqual(timeTicks(at("12:32:48"), at("14:43:00"), 0), ["13:00", "13:30", "14:00", "14:30"].map((time) => at(`${time}:00`)))
})

test("value ticks are round, whole and reach the highest value", () => {
  assert.deepEqual(valueTicks(1), [0, 1])
  assert.deepEqual(valueTicks(3), [0, 1, 2, 3])
  assert.deepEqual(valueTicks(765), [0, 200, 400, 600, 800])
  assert.deepEqual(valueTicks(12_430), [0, 5000, 10_000, 15_000])
})

test("names, servers and referrers never reach the browser", () => {
  const data = {
    activeVoiceConnections: [{ guildId: "111", guildName: "Private Guild", channelId: "c", listeners: 3 }],
    topPages: [{ path: "/control-panel/admin", views: 9 }],
    sourceDistribution: [{ name: "/control-panel/admin", value: 9, color: "" }],
    referrerHosts: [{ host: "secret.example", views: 1 }],
    referrerPaths: [{ host: "secret.example", path: "/x", views: 1 }],
    forumEvents: [{ actorName: "Some Person" }],
    performanceMetrics: [{ metric: "Top Route", value: "/control-panel/admin", detail: "" }],
  } as unknown as AnalyticsOverview
  const result = forVisitors(data)
  assert.equal(result.voiceConnectionSummary?.listeners, 3)
  assert.doesNotMatch(JSON.stringify(result), /111|Private Guild|admin|secret\.example|Some Person/)
})
