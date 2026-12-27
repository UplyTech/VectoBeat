import test from "node:test"
import assert from "node:assert/strict"
import type { NextRequest } from "next/server"
import { codeIn, serviceOf } from "@/components/panel/links"
import { wrapWords } from "@/components/panel/recap-art"
import { busiest, compare } from "@/components/panel/stats-math"
import { EVENING_FROM, blocksOf, minutesOf, nextStart } from "@/components/panel/week"
import { createPersonalStatsHandler, forgetMusicStats } from "@/lib/personal-stats"

test("links are recognised by their host, codes in every spelling", () => {
  assert.equal(serviceOf("https://open.spotify.com/playlist/37i9"), "spotify")
  assert.equal(serviceOf("https://music.apple.com/de/playlist/x/pl.1"), "applemusic")
  assert.equal(serviceOf("https://spotify.com.evil.test/x"), null)
  assert.equal(serviceOf("friday"), null)
  assert.equal(codeIn("abcde fghjk"), "ABCDE-FGHJK")
  assert.equal(codeIn("https://vectobeat.uplytech.de/playlist/ABCDE-FGHJK?x=1"), "ABCDE-FGHJK")
  assert.equal(codeIn("https://open.spotify.com/playlist/ABCDEFGHJK"), null)
  assert.equal(codeIn("friday"), null)
})

const entry = { id: "a", playlist: "friday", days: [4], time: "20:00", channelId: "11", enabled: true, duration: 90 * 60_000 }

test("an entry becomes a block on each of its days, as long as its playlist", () => {
  const { evening, earlier } = blocksOf([{ ...entry, days: [2, 4] }, { ...entry, id: "b", time: "09:00" }])
  assert.deepEqual(evening.map((block) => [block.entry.id, block.day, block.from, block.to]), [["a", 2, 1200, 1290], ["a", 4, 1200, 1290]])
  assert.deepEqual(earlier.map((block) => [block.entry.id, block.day]), [["b", 4]])
})

test("blocks stay on their day, have a readable height and share the width when they overlap", () => {
  const { evening } = blocksOf([{ ...entry, time: "23:30" }, { ...entry, id: "b", time: "23:40", duration: 1000 }])
  assert.deepEqual(evening.map(({ to, lane, lanes }) => [to, lane, lanes]), [[1440, 0, 2], [1440, 1, 2]])
  assert.ok(evening.every((block) => block.to - block.from >= 45 && block.from >= EVENING_FROM))
  assert.equal(minutesOf("20:15"), 1215)
})

test("the next start is looked for in the zone of the server", () => {
  // Friday, 25 December 2026, 19:30 in Berlin and already Saturday in Tokyo.
  const now = new Date("2026-12-25T18:30:00Z")
  assert.deepEqual(nextStart([entry], "Europe/Berlin", now), { entry, inDays: 0 })
  assert.deepEqual(nextStart([entry], "Asia/Tokyo", now), { entry, inDays: 6 })
  assert.equal(nextStart([{ ...entry, enabled: false }], "Europe/Berlin", now), null)
})

test("the busiest time is a stretch of hours and may go past midnight", () => {
  const hours = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0))
  hours[4][20] = 9
  hours[4][21] = 14
  hours[4][22] = 12
  hours[4][0] = 2
  hours[1][20] = 3
  assert.deepEqual(busiest(hours), { weekday: 4, from: 20, to: 23, songs: 35, share: 35 / 40 })
  assert.equal(busiest(hours.map((day) => day.map(() => 0))), null)
})

test("a change is only called one when it is large enough", () => {
  assert.deepEqual(compare(214, 160), { kind: "more", percent: 34 })
  assert.deepEqual(compare(100, 104), { kind: "same", percent: -4 })
  assert.deepEqual(compare(50, 100), { kind: "less", percent: -50 })
  assert.equal(compare(5, 0), null)
})

test("own statistics belong to whoever is signed in", async () => {
  const calls: unknown[][] = []
  const handler = (valid: boolean) =>
    createPersonalStatsHandler({ verifyUser: (async () => ({ valid })) as any, call: async (...args) => (calls.push(args), { status: 200, body: {} }) })
  const request = {} as NextRequest
  assert.equal((await handler(false)(request, { discordId: "42", step: "delete" })).status, 401)
  assert.equal((await handler(true)(request, { discordId: "42", step: "constructor" })).status, 400)
  assert.equal(calls.length, 0)
  await handler(true)(request, { discordId: "42", step: "on", actorId: "1" })
  assert.deepEqual(calls, [["0", "me-stats-set", { on: true, actorId: "42" }]])
})

test("words on a picture break into lines and end with an ellipsis", () => {
  const width = (line: string) => line.length
  assert.deepEqual(wrapWords("Our November in music", 12, 3, width), ["Our November", "in music"])
  assert.deepEqual(wrapWords("one two three four", 7, 1, width), ["one tw…"])
  assert.deepEqual(wrapWords("Donaudampfschiff", 8, 2, width), ["Donauda…"])
})

test("a deleted account is forgotten by the bot too", async () => {
  const calls: unknown[][] = []
  const answer = (status: number) => async (...args: unknown[]) => (calls.push(args), { status, body: {} })
  assert.equal(await forgetMusicStats("42", answer(200)), true)
  assert.equal(await forgetMusicStats("42", answer(503)), false)
  assert.deepEqual(calls[0], ["0", "me-stats-delete", { actorId: "42" }])
})
