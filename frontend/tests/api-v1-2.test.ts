import test from "node:test"
import assert from "node:assert/strict"
import { setup, read, request, none, GUILD, code, TOKEN, type Options } from "./support/api-v1"

test("the test event reports what your address answered", async () => {
  const { api, calls } = setup()
  assert.deepEqual(await read(await api.testWebhook(request("POST"), none)), { status: 200, body: { delivered: true, status: 204 } })
  assert.deepEqual(calls, [["webhook", GUILD, "test"]])
  const failing = async (webhook: Options["webhook"]) => code(await setup({ webhook }).api.testWebhook(request("POST"), none))
  assert.deepEqual(await failing({ delivered: false, reason: "webhooks_disabled" }), [409, "webhooks_disabled"])
  assert.deepEqual(await failing({ delivered: false, reason: "missing_endpoint" }), [409, "missing_endpoint"])
  assert.deepEqual(await failing({ delivered: false, reason: "bad_status", status: 500 }), [502, "webhook_failed"])
})

test("use is recorded without the token, reads only now and then", async () => {
  const { api, audit } = setup()
  await api.queue(request(), none)
  await api.queue(request(), none)
  await api.addTrack(request("POST", { query: "x" }), none)
  await api.addTrack(request("POST", { query: "x" }), none)
  assert.deepEqual(audit.map((event) => event.metadata.endpoint), ["GET /api/v1/queue", "POST /api/v1/queue/tracks", "POST /api/v1/queue/tracks"])
  assert.equal(JSON.stringify(audit).includes(TOKEN), false)
})
