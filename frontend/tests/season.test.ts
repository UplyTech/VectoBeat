import assert from "node:assert/strict"
import test from "node:test"
import { clockOf, firstAdvent, seasonAt } from "@/lib/season"

const on = (day: string) => seasonAt(clockOf(`?date=${day}`))

test("Advent begins on the fourth Sunday before Christmas Day", () => {
  assert.deepEqual([2022, 2023, 2026, 2027].map((year) => firstAdvent(year)).map((date) => [date.getMonth() + 1, date.getDate(), date.getDay()]), [[11, 27, 0], [12, 3, 0], [11, 29, 0], [11, 28, 0]])
})

test("one more candle every Sunday, none from Christmas Eve on", () => {
  assert.equal(on("2026-11-28"), null)
  assert.deepEqual(["2026-11-29", "2026-12-05", "2026-12-06", "2026-12-13", "2026-12-20", "2026-12-23"].map((day) => (on(day) as any).candles), [1, 1, 2, 3, 4, 4])
  assert.deepEqual(on("2026-12-24"), { id: "winter", candles: null })
  assert.deepEqual(on("2026-12-30"), { id: "winter", candles: null })
  // The fourth Sunday may be Christmas Eve itself.
  assert.deepEqual([on("2023-12-23"), on("2023-12-24")], [{ id: "winter", candles: 3 }, { id: "winter", candles: null }])
})

test("Halloween, New Year and the birthday have their days", () => {
  assert.deepEqual(["2026-10-23", "2026-10-24", "2026-10-31", "2026-11-01"].map((day) => on(day)?.id ?? null), [null, "halloween", "halloween", null])
  assert.deepEqual([on("2026-12-31"), on("2027-01-01"), on("2027-01-02")], [{ id: "newyear", year: 2027 }, { id: "newyear", year: 2027 }, null])
  assert.deepEqual([on("2027-02-28"), on("2027-03-01"), on("2027-03-07"), on("2027-03-08")], [null, { id: "birthday", years: 6 }, { id: "birthday", years: 6 }, null])
})

test("most of the year is an ordinary day", () => {
  let festive = 0
  for (let day = 0; day < 365; day += 1) if (seasonAt(new Date(2027, 0, 1 + day))) festive += 1
  assert.ok(festive < 55, String(festive))
})

test("only a complete date changes the clock", () => {
  const now = new Date(2026, 5, 1)
  for (const search of ["", "?date=", "?date=2026-1-1", "?update=2026-10-31", "?date=2026-10-31x"]) assert.equal(clockOf(search, now), now)
  assert.equal(clockOf("?a=1&date=2026-10-31&b=2", now).getMonth(), 9)
})
