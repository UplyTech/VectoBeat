/**
 * R6-11: only a failed control call puts its endpoint on the cooldown. After
 * a failed one the status read skips the endpoint; after a successful one
 * (which also lifts the cooldown) it reaches the same endpoint again.
 * A stand-in for the bot on 127.0.0.1; no other network access.
 */
import test from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import type { AddressInfo } from "node:net"

const BOT_KEY = "status-api-key-for-cooldown-test"
let failControl = false
const seen: string[] = []
const server = http.createServer((req, res) => {
  seen.push(`${req.method} ${req.url}`)
  req.resume()
  req.on("end", () => {
    const isControl = (req.url ?? "").includes("/control/")
    const status = isControl && failControl ? 500 : 200
    res.writeHead(status, { "content-type": "application/json" })
    res.end(JSON.stringify(status === 200 ? { ok: true, guildIds: ["1"] } : { error: "boom" }))
  })
})

let botStatus: typeof import("@/lib/bot-status")

test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const { port } = server.address() as AddressInfo
  Object.assign(process.env, {
    STATUS_API_KEY: BOT_KEY,
    BOT_STATUS_API_URL: `http://127.0.0.1:${port}/status`,
    STATUS_API_URL: `http://127.0.0.1:${port}/status`,
  })
  delete process.env.SKIP_BOT_STATUS
  delete process.env.SKIP_REMOTE_METRICS
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  botStatus = require("@/lib/bot-status")
})
test.after(() => {
  server.close()
})

test("a failed control call puts the endpoint on cooldown for status reads", async () => {
  failControl = true
  try {
    assert.equal(await botStatus.sendBotControlAction("restart"), false)
  } finally {
    failControl = false
  }
  seen.length = 0
  assert.equal(await botStatus.getBotStatus(), null)
  assert.ok(!seen.some((entry) => entry.startsWith("GET /status")), "the status read used the endpoint during its cooldown")
})

test("a successful control call does not put the endpoint on cooldown for status reads", async () => {
  assert.equal(await botStatus.sendBotControlAction("restart"), true)
  seen.length = 0
  const status = await botStatus.getBotStatus()
  assert.deepEqual(status, { ok: true, guildIds: ["1"] })
  assert.ok(
    seen.some((entry) => entry.startsWith("GET /status")),
    "the status read skipped the endpoint after a successful control call",
  )
})
