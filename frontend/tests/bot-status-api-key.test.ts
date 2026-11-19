/**
 * R5-2: the frontend → bot chain. The bot's status API accepts only
 * `Authorization: Bearer <STATUS_API_KEY>` (bot/src/services/status_api_service.py,
 * `_authorized`). A stand-in for the bot on 127.0.0.1 answers 401 to anything
 * else; every frontend caller must get through with the status_api key from
 * the env, must not send other service keys, and must not put the key into
 * the URL.
 */
import test from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import type { AddressInfo } from "node:net"

const BOT_KEY = "status-api-key-for-bot-test"
const OTHER_KEYS = {
  STATUS_API_PUSH_SECRET: "push-secret-for-bot-test",
  CONTROL_PANEL_API_KEY: "control-panel-key-for-bot-test",
  SERVER_SETTINGS_API_KEY: "server-settings-key-for-bot-test",
}

type Seen = { method: string; url: string; authorization: string; headers: string }
const seen: Seen[] = []
const server = http.createServer((req, res) => {
  seen.push({
    method: req.method ?? "",
    url: req.url ?? "",
    authorization: String(req.headers.authorization ?? ""),
    headers: JSON.stringify(req.headers),
  })
  req.resume()
  req.on("end", () => {
    const ok = req.headers.authorization === `Bearer ${BOT_KEY}`
    res.writeHead(ok ? 200 : 401, { "content-type": "application/json" })
    res.end(JSON.stringify(ok ? { ok: true, guildIds: ["1"] } : { error: "unauthorized" }))
  })
})

let botControl: typeof import("@/lib/bot-control")
let botStatus: typeof import("@/lib/bot-status")

test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const { port } = server.address() as AddressInfo
  Object.assign(process.env, OTHER_KEYS, {
    STATUS_API_KEY: BOT_KEY,
    BOT_STATUS_API_URL: `http://127.0.0.1:${port}/status`,
    STATUS_API_URL: `http://127.0.0.1:${port}/status`,
  })
  delete process.env.SKIP_BOT_STATUS
  delete process.env.SKIP_REMOTE_METRICS
  /* eslint-disable @typescript-eslint/no-require-imports */
  botControl = require("@/lib/bot-control")
  botStatus = require("@/lib/bot-status")
  /* eslint-enable @typescript-eslint/no-require-imports */
})
test.after(() => {
  server.close()
})
test.beforeEach(() => {
  seen.length = 0
})

const assertOnlyBotKey = () => {
  assert.ok(seen.length > 0, "the bot was not called")
  const last = seen[seen.length - 1]
  assert.equal(last.authorization, `Bearer ${BOT_KEY}`)
  for (const entry of seen) {
    for (const other of Object.values(OTHER_KEYS)) {
      assert.ok(!entry.headers.includes(other), "another service key was sent to the bot")
    }
    assert.ok(!entry.url.includes(BOT_KEY), "the key was put into the URL")
    assert.ok(!/[?&](token|key|api_key)=/.test(entry.url), "a token query parameter was sent")
  }
}

// Only a failed control call puts its endpoint on the cooldown (R6-11, bot-control-cooldown.test.ts).
test("the status read gets past the bot's check", async () => {
  const status = await botStatus.getBotStatus()
  assert.deepEqual(status, { ok: true, guildIds: ["1"] })
  assertOnlyBotKey()
})

test("emitBotControl (hot patch, defaults broadcast) gets past the bot's check", async () => {
  assert.equal(await botControl.emitBotControl("/control/hot-patch", { a: 1 }), true)
  assertOnlyBotKey()
})

test("reconcile and control actions get past the bot's check", async () => {
  assert.equal(await botStatus.notifySettingsChange("123"), true)
  assertOnlyBotKey()
  seen.length = 0
  assert.equal(await botStatus.triggerRoutingRebalance("123"), true)
  assertOnlyBotKey()
  seen.length = 0
  assert.equal(await botStatus.sendBotControlAction("restart"), true)
  assertOnlyBotKey()
})
