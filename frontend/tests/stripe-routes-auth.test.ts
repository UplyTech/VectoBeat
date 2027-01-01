/**
 * The other Stripe routes: the billing portal needs the account's session,
 * donations never adopt or edit a customer found by a typed-in email nor read
 * another account's saved address, and the portal return URL stays on site.
 */
import test from "node:test"
import assert from "node:assert/strict"
import https from "node:https"
import http from "node:http"
import { NextRequest } from "next/server"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;(https as unknown as Record<string, unknown>).request = blocked
;(http as unknown as Record<string, unknown>).request = blocked
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_placeholder_for_tests"
// These tests cover the routes with sales on; the switch itself: payments-gate.test.ts.
process.env.PAYMENTS_ENABLED = "true"

 
const db = require("@/lib/db") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: any }
 

const OWNER = "111111111111111111"
const VICTIM = "999999999999999999"
const OWNER_KEY = `vbk_${OWNER}_signature`

type Calls = { portal: string[]; listed: number; created: Array<Record<string, unknown>>; prefs: string[]; sessions: Array<Record<string, any>> }
const calls: Calls = { portal: [], listed: 0, created: [], prefs: [], sessions: [] }
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  calls.portal = []
  calls.listed = 0
  calls.created = []
  calls.prefs = []
  calls.sessions = []
  patch(db, "verifyUserApiKey", (key: string, id: string) => key === OWNER_KEY && id === OWNER)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, email: null, guilds: [] }))
  patch(db, "getUserContact", async (id: string) => ({ email: null, phone: null, stripeCustomerId: `cus_${id}` }))
  patch(db, "getUserPreferences", async (id: string) => {
    calls.prefs.push(id)
    return { fullName: "Saved Name", addressCountry: "DE", addressCity: "Somewhere" }
  })
  patch(stripe.billingPortal.sessions, "create", async ({ customer, return_url }: { customer: string; return_url: string }) => {
    calls.portal.push(`${customer} ${return_url}`)
    return { url: "https://billing.example.test/portal" }
  })
  patch(stripe.customers, "list", async () => {
    calls.listed += 1
    return { data: [{ id: "cus_victim", email: "victim@example.test", metadata: {} }] }
  })
  patch(stripe.customers, "create", async (params: Record<string, unknown>) => {
    calls.created.push(params)
    return { id: "cus_donation", ...params }
  })
  patch(stripe.customers, "update", async () => {
    throw new Error("donations must not update customers")
  })
  patch(stripe.checkout.sessions, "create", async (params: Record<string, any>) => {
    calls.sessions.push(params)
    return { url: "https://checkout.example.test/donation" }
  })
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const post = (url: string, body: Record<string, unknown>, key?: string) =>
  new NextRequest(
    new Request(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(body),
    }),
  )

 
const load = (path: string) => require(path)

test("billing portal refuses a request without the account's session", async () => {
  const { POST } = load("@/app/api/billing/portal/route")
  assert.equal((await POST(post("https://vectobeat.example/api/billing/portal", { discordId: VICTIM }))).status, 401)
  assert.equal((await POST(post("https://vectobeat.example/api/billing/portal", { discordId: VICTIM }, OWNER_KEY))).status, 401)
  assert.equal(calls.portal.length, 0)
  assert.equal((await POST(post("https://vectobeat.example/api/billing/portal", { discordId: OWNER }, OWNER_KEY))).status, 200)
  assert.equal(calls.portal.length, 1)
  assert.ok(calls.portal[0].startsWith(`cus_${OWNER} `))
})

test("a donation never adopts or edits a customer found by email, nor reads a foreign address", async () => {
  const { POST } = load("@/app/api/donate/route")
  const res = await POST(
    post("https://vectobeat.example/api/donate", { email: "victim@example.test", discordId: VICTIM, amount: 5 }),
  )
  assert.equal(res.status, 200)
  assert.equal(calls.listed, 0)
  assert.deepEqual(calls.prefs, [], "another account's saved address was read")
  assert.equal(calls.created.length, 0, "without a sign-in nobody creates customers at Stripe")
  assert.equal(calls.sessions[0].customer_email, "victim@example.test")
  assert.equal(calls.sessions[0].customer_update, undefined, "Stripe refuses it without a customer")
  assert.deepEqual(calls.sessions[0].allowed_payment_method_types, ["card"])
})

test("a signed-in donor still gets their own saved address", async () => {
  const { POST } = load("@/app/api/donate/route")
  const res = await POST(post("https://vectobeat.example/api/donate", { email: "me@example.test", discordId: OWNER, amount: 5 }, OWNER_KEY))
  assert.equal(res.status, 200)
  assert.deepEqual(calls.prefs, [OWNER])
  assert.equal(calls.created.length, 1)
  assert.equal(calls.created[0].name, "Saved Name")
  assert.deepEqual(calls.sessions[0].customer_update, { address: "auto", name: "auto" })
})

test("what Stripe says about a failure stays on the server", async () => {
  patch(stripe.checkout.sessions, "create", async () => {
    throw new Error("No such account acct_secret")
  })
  const { POST } = load("@/app/api/donate/route")
  const original = console.error
  console.error = () => undefined
  try {
    const res = await POST(post("https://vectobeat.example/api/donate", { amount: 5 }))
    assert.equal(res.status, 500)
    assert.doesNotMatch(await res.text(), /acct_/)
  } finally {
    console.error = original
  }
})

test("the stripe portal only returns to a path on this site", async () => {
  const { POST } = load("@/app/api/stripe/portal/route")
  await POST(post("https://vectobeat.example/api/stripe/portal", { discordId: OWNER, returnUrl: "https://evil.example.test/" }, OWNER_KEY))
  await POST(post("https://vectobeat.example/api/stripe/portal", { discordId: OWNER, returnUrl: "//evil.example.test/" }, OWNER_KEY))
  await POST(post("https://vectobeat.example/api/stripe/portal", { discordId: OWNER, returnUrl: "/account?billing=1" }, OWNER_KEY))
  assert.equal(calls.portal.length, 3)
  for (const entry of calls.portal) assert.ok(!entry.includes("evil.example.test"), entry)
  assert.ok(calls.portal[2].endsWith("/account?billing=1"))
})
