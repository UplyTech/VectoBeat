import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"
import { beatsPerLight, lightAt, MOST_LIGHT_CHANGES, nodAt } from "@/lib/sound/beat"
import { degreesAt, inLoop, SECONDS_PER_TURN, secondsOf, turnBetween } from "@/lib/sound/spin"
import { loopSeconds, TUNES, tuneFile } from "@/lib/sound/tunes"

const root = process.cwd()

test("the light never changes more than three times a second, also with very fast music", () => {
  for (let bpm = 40; bpm <= 400; bpm += 1) {
    const beatSeconds = 60 / bpm
    const changes: number[] = []
    let before = lightAt(0, bpm, 2)
    for (let t = 0; t < 12; t += 0.002) {
      const now = lightAt(t / beatSeconds, bpm, 2)
      if (now !== before) changes.push(t)
      before = now
    }
    const most = Math.max(...changes.map((start) => changes.filter((t) => t >= start && t < start + 0.999).length))
    assert.ok(most <= MOST_LIGHT_CHANGES, `${bpm} beats: ${most} changes`)
  }
  assert.deepEqual([78, 122, 132, 179, 180].map(beatsPerLight), [1, 1, 1, 1, 2])
})

test("heads go down on the beat and up in between", () => {
  assert.equal(nodAt(4), 1)
  assert.ok(nodAt(4.5) < 0.001)
})

test("the record turns the short way round and 33 times a minute", () => {
  assert.ok(Math.abs(turnBetween(3.1, -3.1) - 0.0832) < 0.001)
  assert.ok(Math.abs(turnBetween(-3.1, 3.1) + 0.0832) < 0.001)
  assert.ok(Math.abs(secondsOf(Math.PI * 2) - SECONDS_PER_TURN) < 1e-9)
  assert.equal(degreesAt(SECONDS_PER_TURN / 4), 90)
  assert.equal(inLoop(-1, 10), 9)
})

test("tempo and length in the app match the script that makes the files, and every file is there and small", () => {
  const script = ["make-tunes.py", "tunes/calm.py", "tunes/loud.py"].map((file) => fs.readFileSync(path.join(root, "scripts", file), "utf8")).join("\n")
  for (const tune of TUNES) {
    const name = script.match(new RegExp(`"${tune.id}": (\\w+)`))?.[1]
    assert.ok(script.split(`def ${name}():`)[1].includes(`Song(${tune.bpm}, ${tune.bars})`), tune.id)
    const size = fs.statSync(path.join(root, "public", tuneFile(tune.id))).size
    // 112 kbit per second, plus what stands in front of and behind the loop
    assert.ok(Math.abs(size / 14_000 - loopSeconds(tune) - 0.5) < 0.2, `${tune.id}: ${size}`)
  }
})

/** The code of the audio thread, with a test instead of a browser around it. */
const player = (rate = 8000) => {
  let made: any
  class AudioWorkletProcessor {
    port = { onmessage: null as any, sent: [] as any[], postMessage(data: any) { this.sent.push(data) } }
  }
  vm.runInNewContext(fs.readFileSync(path.join(root, "public", "audio", "record-player.js"), "utf8"), { AudioWorkletProcessor, sampleRate: rate, registerProcessor: (_name: string, Kind: any) => (made = new Kind()) })
  const send = (data: object) => made.port.onmessage({ data })
  const run = (seconds: number) => {
    const sound: number[] = []
    for (let n = 0; n < (seconds * rate) / 128; n += 1) {
      const out = [new Float32Array(128), new Float32Array(128)]
      made.process([], [out])
      sound.push(...out[0])
    }
    return sound
  }
  return { send, run, at: () => made.at / rate, rate: () => made.rate as number }
}

test("the record starts, stops, and follows the hand forwards and backwards", () => {
  const { send, run, at, rate } = player()
  const ramp = Float32Array.from({ length: 16_100 }, (_, i) => Math.sin(i / 9))
  send({ type: "record", channels: [ramp], start: 50, length: 16_000 })
  assert.ok(run(0.2).every((value) => value === 0), "silent before the motor runs")
  send({ type: "motor", on: true })
  run(2)
  assert.ok(Math.abs(rate() - 1) < 0.001)
  const before = at()
  send({ type: "hand", at: before - 0.5 })
  const pulled = run(0.05)
  assert.ok(rate() < -1, "turns backwards")
  assert.ok(pulled.some((value) => Math.abs(value) > 0.3), "and is heard while it does")
  run(0.6)
  assert.ok(Math.abs(at() - (before - 0.5)) < 0.01, "ends where the hand is")
  assert.ok(run(0.1).every((value) => Math.abs(value) < 0.02), "a held record is silent")
  send({ type: "hand", at: null })
  run(1.5)
  assert.ok(Math.abs(rate() - 1) < 0.001, "goes on after letting go")
  send({ type: "motor", on: false })
  run(1.5)
  assert.ok(Math.abs(rate()) < 0.001)
  assert.ok(run(0.1).every((value) => Math.abs(value) < 0.001))
})
