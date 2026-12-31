import test from "node:test"
import assert from "node:assert/strict"
import { fromUtcWindow, toUtcWindow } from "@/components/panel/hours"

test("hours are shown in the time of the viewer and stored in UTC", () => {
  assert.deepEqual(fromUtcWindow("23:30-06:00", 60), ["00:30", "07:00"])
  assert.equal(toUtcWindow("00:30", "07:00", 60), "23:30-06:00")
  assert.equal(toUtcWindow("22:00", "02:00", -330), "03:30-07:30")
  assert.equal(fromUtcWindow("", 60), null)
  assert.equal(fromUtcWindow("nonsense", 60), null)
})
