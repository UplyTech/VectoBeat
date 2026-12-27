import assert from "node:assert/strict"
import test from "node:test"
import { CHANGE_SECONDS, END_SECONDS, filmKind, filmSeconds, frameAt, loudnessAt, SLIDE_SECONDS } from "@/lib/film-timeline"

test("every picture has its time, and the next one slides over at the end", () => {
  assert.deepEqual(frameAt(0, 3), { index: 0, share: 0, over: 0 })
  assert.equal(frameAt(SLIDE_SECONDS + 0.01, 3).index, 1)
  assert.equal(frameAt(SLIDE_SECONDS - CHANGE_SECONDS - 0.01, 3).over, 0)
  assert.ok(frameAt(SLIDE_SECONDS - 0.01, 3).over > 0.99)
})

test("the last picture stays and nothing comes after it", () => {
  const total = filmSeconds(3)
  assert.equal(total, 3 * SLIDE_SECONDS + END_SECONDS)
  assert.deepEqual(frameAt(total, 3), { index: 2, share: 1, over: 0 })
  assert.equal(frameAt(total + 5, 3).index, 2)
  assert.equal(frameAt(SLIDE_SECONDS - 0.01, 1).over, 0)
})

test("the music starts and ends at zero", () => {
  assert.deepEqual([loudnessAt(0, 20), loudnessAt(10, 20), loudnessAt(20, 20), loudnessAt(21, 20)], [0, 1, 0, 0])
})

test("MP4 is taken where it exists, WebM otherwise, and nothing where films cannot be made", () => {
  assert.equal(filmKind((type) => type.includes("mp4"))?.ending, "mp4")
  assert.equal(filmKind((type) => type.includes("webm"))?.ending, "webm")
  assert.equal(filmKind(() => false), null)
})
