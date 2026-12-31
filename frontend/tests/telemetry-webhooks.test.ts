import test from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { NextRequest } from "next/server"
import { createWebhookDelivery, isPrivateAddress, postToCustomer } from "@/lib/telemetry-webhooks"
import { parseBotJson, readTelemetryEvent } from "@/lib/telemetry-event"
import { defaultServerFeatureSettings } from "@/lib/server-settings"

const setup = (settings: Record<string, unknown> = {}, answer: number | Error = 204) => {
  const sent: Array<{ url: string; body: string; headers: Record<string, string> }> = []
  const deliver = createWebhookDelivery({
    fetchSettings: async () => ({ ...defaultServerFeatureSettings, exportWebhooks: true, webhookEndpoint: "https://example.com/hook", ...settings }),
    send: async (url, body, headers) => {
      sent.push({ url, body, headers })
      if (answer instanceof Error) throw answer
      return answer
    },
  })
  return { deliver, sent }
}

test("an event arrives in the documented envelope, signed over the exact body", async () => {
  const { deliver, sent } = setup({ webhookSecret: "s3cret" })
  assert.deepEqual(await deliver({ guildId: "42", event: "play", payload: { a: 1 }, shardId: 3 }), { delivered: true, status: 204 })
  const body = JSON.parse(sent[0].body)
  assert.deepEqual(Object.keys(body), ["ts", "event", "guildId", "shardId", "source", "data"])
  assert.deepEqual([body.event, body.guildId, body.shardId, body.source, body.data], ["track_start", "42", 3, "bot", { a: 1 }])
  assert.equal(sent[0].headers["x-vectobeat-signature"], createHmac("sha256", "s3cret").update(sent[0].body).digest("hex"))
})

test("without a secret there is no signature", async () => {
  const { deliver, sent } = setup()
  await deliver({ guildId: "42", event: "test", payload: {} })
  assert.equal("x-vectobeat-signature" in sent[0].headers, false)
})

test("the chosen events are a filter, the test event always passes", async () => {
  const { deliver, sent } = setup({ webhookEvents: ["queue_idle"] })
  assert.equal((await deliver({ guildId: "42", event: "play", payload: {} })).reason, "event_not_allowed")
  assert.equal((await deliver({ guildId: "42", event: "queue_finished", payload: {} })).delivered, true)
  assert.equal((await deliver({ guildId: "42", event: "test", payload: {} })).delivered, true)
  assert.equal(sent.length, 2)
})

test("switched off, no address, a bad answer and no answer are told apart", async () => {
  const run = (settings: Record<string, unknown>, answer?: number | Error) => setup(settings, answer).deliver({ guildId: "42", event: "test", payload: {} })
  assert.deepEqual(await run({ exportWebhooks: false }), { delivered: false, reason: "webhooks_disabled" })
  assert.deepEqual(await run({ webhookEndpoint: " " }), { delivered: false, reason: "missing_endpoint" })
  assert.deepEqual(await run({}, 500), { delivered: false, status: 500, reason: "bad_status" })
  assert.deepEqual(await run({}, 302), { delivered: false, status: 302, reason: "bad_status" })
  assert.deepEqual(await run({}, new Error("refused")), { delivered: false, reason: "network_error" })
})

test("addresses inside our own network are recognised", () => {
  for (const address of ["127.0.0.1", "10.1.2.3", "172.18.0.4", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "::ffff:7f00:1", "64:ff9b::a00:1", "nonsense"]) assert.equal(isPrivateAddress(address), true, address)
  for (const address of ["93.184.216.34", "8.8.8.8", "2606:2800:220:1::1", "::ffff:8.8.8.8"]) assert.equal(isPrivateAddress(address), false, address)
})

test("nothing is sent to our own network, by address or by name", async () => {
  const hits: string[] = []
  const server = createServer((request, response) => {
    hits.push(request.url ?? "")
    response.statusCode = 202
    response.end()
  }).listen(0, "127.0.0.1")
  await new Promise((resolve) => server.once("listening", resolve))
  const { port } = server.address() as AddressInfo
  try {
    for (const host of ["127.0.0.1", "localhost", "[::1]", "2130706433"]) await assert.rejects(postToCustomer(`http://${host}:${port}/x`, "{}", {}, false), /not public/, host)
    await assert.rejects(postToCustomer("file:///etc/passwd", "{}", {}, false))
    assert.equal(hits.length, 0)
    assert.equal(await postToCustomer(`http://127.0.0.1:${port}/ok`, "{}", {}, true), 202)
  } finally {
    server.close()
  }
})

test("the envelope of the bot is understood, long ids stay exact", () => {
  const body = parseBotJson('{"ts":1,"event":"skip","guild_id":123456789012345678,"shard_id":2,"data":{"actor_id":987654321098765432,"queue_length":4}}')
  assert.deepEqual(readTelemetryEvent(body), {
    event: "skip",
    guildId: "123456789012345678",
    shardId: 2,
    source: "bot",
    payload: { actor_id: "987654321098765432", queue_length: 4 },
  })
})

test("the older envelope with guildId and payload still works", () => {
  assert.deepEqual(readTelemetryEvent({ event: "play", guildId: "42", shardId: "1", source: "x", payload: { a: 1 } }), { event: "play", guildId: "42", shardId: 1, source: "x", payload: { a: 1 } })
  assert.equal(readTelemetryEvent({ event: "play" }), null)
  assert.equal(readTelemetryEvent(null), null)
})

test("the ingest route accepts what the bot sends", async () => {
  const before = process.env.TELEMETRY_INGEST_TOKEN
  process.env.TELEMETRY_INGEST_TOKEN = "ingest-test-token"
  try {
    const { POST } = await import("@/app/api/telemetry/ingest/route")
    const send = (body: string) => POST(new NextRequest("https://vectobeat.example/api/telemetry/ingest", { method: "POST", headers: { authorization: "Bearer ingest-test-token" }, body }))
    const answer = await send('{"ts":1,"event":"play","guild_id":123456789012345678,"shard_id":0,"data":{}}')
    assert.deepEqual([answer.status, (await answer.json()).reason], [200, "webhooks_disabled"])
    assert.equal((await send("not json")).status, 400)
  } finally {
    if (before === undefined) delete process.env.TELEMETRY_INGEST_TOKEN
    else process.env.TELEMETRY_INGEST_TOKEN = before
  }
})
