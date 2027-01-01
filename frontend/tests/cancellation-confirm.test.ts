/**
 * Owner decision 19.11.2026 and automatic review: the confirmation link ends
 * matching subscriptions at the end of the term. Fake Prisma and a Stripe
 * stub; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import { confirmCancellation } from "@/lib/cancellation-confirm"
import { createConfirmHandler } from "@/app/api/contract-cancellation/confirm/route"
import { sourceOf } from "./sources"
import { declaration, stripeStub, sub, mailbox, TOKEN, NOW } from "./support/cancellation-confirm"

test("one click ends every matching active or trialing subscription at period end, by Stripe and account email", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [declaration()],
    userContact: [
      { discordId: "111111111111111111", email: "kunde@example.test", stripeCustomerId: "cus_account" },
      { discordId: "222222222222222222", email: "konto@example.test", stripeCustomerId: "cus_stripe" },
    ],
    subscription: [],
  }
  const { client, calls } = stripeStub(
    { "kunde@example.test": ["cus_stripe"] },
    {
      cus_stripe: [sub("sub_active", "active"), sub("sub_trial", "trialing"), sub("sub_old", "canceled"), sub("sub_due", "past_due")],
      cus_account: [sub("sub_yearly", "active", { schedule: "sub_sched_1" })],
    },
  )
  const { mails, send } = mailbox()
  const result = await confirmCancellation(TOKEN, { db: createFakePrisma(tables), stripe: client, send, now: NOW })
  assert.deepEqual(result, { status: "done", mail: "sent" })
  assert.ok(tables.contractCancellation[0].endMailSentAt instanceof Date)
  const updates = calls.filter((call) => call.startsWith("update")).sort()
  assert.deepEqual(updates, [
    'update sub_active {"cancel_at_period_end":true}',
    'update sub_trial {"cancel_at_period_end":true}',
    'update sub_yearly {"cancel_at_period_end":true}',
  ])
  // The yearly plan's follow-up schedule is released before the change.
  assert.ok(calls.indexOf("release sub_sched_1") < calls.indexOf('update sub_yearly {"cancel_at_period_end":true}'))
  assert.equal(tables.contractCancellation[0].cancelledSubscriptions, 3)
  assert.ok(tables.contractCancellation[0].confirmedAt instanceof Date)
  // End date to the address and to the different account address; support copy.
  assert.deepEqual(mails.map((mail) => mail.to).sort(), ["konto@example.test", "kunde@example.test", "support@uplytech.de"])
  const customer = mails.find((mail) => mail.to === "kunde@example.test")!
  assert.match(customer.subject, /Kündigung bestätigt: K-/)
  assert.equal((customer.text!.match(/Pro: endet am/g) ?? []).length, 3)
  assert.match(customer.text!, /12\. Dezember 2026|Dezember 2026|2026|2027/)
})

test("token: used once, expired and wrong tokens change nothing", async () => {
  const tables: Record<string, Row[]> = { contractCancellation: [declaration()], userContact: [], subscription: [] }
  const { client, calls } = stripeStub({ "kunde@example.test": ["cus_1"] }, { cus_1: [sub("sub_1", "active")] })
  const { send } = mailbox()
  const deps = { db: createFakePrisma(tables), stripe: client, send, now: NOW }
  assert.deepEqual(await confirmCancellation(TOKEN, deps), { status: "done", mail: "sent" })
  assert.deepEqual(await confirmCancellation(TOKEN, deps), { status: "gone" }, "second use")
  assert.deepEqual(await confirmCancellation("B".repeat(43), deps), { status: "invalid" }, "unknown token")
  assert.deepEqual(await confirmCancellation("short", deps), { status: "invalid" }, "malformed")
  assert.deepEqual(await confirmCancellation(undefined, deps), { status: "invalid" })
  assert.equal(calls.filter((call) => call.startsWith("update")).length, 1)

  const expired: Record<string, Row[]> = {
    contractCancellation: [declaration({ confirmTokenExpiresAt: new Date(NOW.getTime() - 1) })],
    userContact: [],
    subscription: [],
  }
  const later = stripeStub({ "kunde@example.test": ["cus_1"] }, { cus_1: [sub("sub_1", "active")] })
  assert.deepEqual(await confirmCancellation(TOKEN, { ...deps, db: createFakePrisma(expired), stripe: later.client }), { status: "gone" })
  assert.equal(later.calls.length, 0)
  assert.equal(expired.contractCancellation[0].confirmedAt, null)
})

test("no match: the same answer, a neutral mail, nothing cancelled", async () => {
  const tables: Record<string, Row[]> = { contractCancellation: [declaration()], userContact: [], subscription: [] }
  const { client, calls } = stripeStub({}, {})
  const { mails, send } = mailbox()
  assert.deepEqual(await confirmCancellation(TOKEN, { db: createFakePrisma(tables), stripe: client, send, now: NOW }), { status: "done", mail: "sent" })
  assert.equal(calls.filter((call) => call.startsWith("update")).length, 0)
  assert.equal(tables.contractCancellation[0].cancelledSubscriptions, 0)
  const customer = mails.find((mail) => mail.to === "kunde@example.test")!
  assert.match(customer.text!, /kein laufendes Abo automatisch gefunden/)
})

test("route: GET changes nothing, POST needs same-origin JSON, 403 for a wrong token, 410 for a used one", async () => {
  const page = sourceOf("app", "vertraege-kuendigen", "bestaetigen", "page.tsx")
  assert.doesNotMatch(page, /confirmCancellation|prisma|stripe|fetch\(/)
  assert.match(page, /referrer: "no-referrer"/)
  const button = sourceOf("components", "cancellation-confirm-button.tsx")
  assert.match(button, /onClick=\{confirm\}/)
  // The effect only reads the fragment; the only request is in confirm().
  const effect = /useEffect\(\(\) => \{([\s\S]*?)\n  \}, \[\]\)/.exec(button)
  assert.ok(effect, "fragment reader")
  assert.doesNotMatch(effect[1], /fetch|confirm\(/, "no automatic POST on page load")
  assert.equal((button.match(/fetch\(/g) ?? []).length, 1)
  const route = sourceOf("app", "api", "contract-cancellation", "confirm", "route.ts")
  assert.doesNotMatch(route, /export (async function|const) GET/)
  // Never behind the sales gate.
  for (const source of [route, sourceOf("lib", "cancellation-confirm.ts")]) {
    assert.doesNotMatch(source, /paymentsEnabled|paymentsDisabledResponse|portalAllowed/)
  }

  const seen: unknown[] = []
  const handler = createConfirmHandler(async (token) => {
    seen.push(token)
    return token === "used" ? { status: "gone" } : token === "good" ? { status: "done", mail: "pending" } : { status: "invalid" }
  })
  const post = (body: unknown, headers: Record<string, string> = { "content-type": "application/json", "sec-fetch-site": "same-origin" }) =>
    handler(new NextRequest(new Request("https://vectobeat.example/api/contract-cancellation/confirm", { method: "POST", headers, body: JSON.stringify(body) })))
  assert.equal((await post({ token: "good" }, { "content-type": "application/json", origin: "https://evil.example", "sec-fetch-site": "cross-site" })).status, 403)
  assert.equal((await post({ token: "good" }, { "content-type": "text/plain" })).status, 415)
  assert.deepEqual(seen, [], "nothing reached the confirmation")
  assert.equal((await post({ token: "wrong" })).status, 403)
  assert.equal((await post({ token: "used" })).status, 410)
  const ok = await post({ token: "good" })
  assert.equal(ok.status, 200)
  assert.deepEqual(await ok.json(), { status: "done", mail: "pending" })
})
