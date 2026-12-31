import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createWebhookTestHandler } from "@/lib/webhook-test"

const ask = (options: { ok?: boolean; tier?: string; result?: object } = {}) => {
  const sent: unknown[] = []
  const handler = createWebhookTestHandler({
    verifyAccess: (async () => (options.ok === false ? { ok: false, status: 403, code: "guild_not_accessible" } : { ok: true, tier: options.tier ?? "pro" })) as any,
    deliver: (async (event: object) => (sent.push(event), options.result ?? { delivered: true, status: 204 })) as any,
  })
  return handler(new NextRequest("https://vectobeat.test/api"), { guildId: "42", discordId: "7" }).then((answer) => ({ ...answer, sent }))
}

test("a test event goes out for managers with the right plan only", async () => {
  assert.equal((await ask({ ok: false })).status, 403)
  assert.deepEqual((await ask({ tier: "free" })).body, { error: "plan_required" })
  const answer = await ask()
  assert.deepEqual([answer.status, answer.body], [200, { delivered: true, status: 204 }])
  assert.deepEqual(answer.sent, [{ guildId: "42", event: "test", payload: { message: "Your webhook works." }, source: "panel" }])
})

test("the reason for a failure is passed on", async () => {
  assert.deepEqual((await ask({ result: { delivered: false, status: 500, reason: "bad_status" } })).body, { delivered: false, status: 500, reason: "bad_status" })
})
