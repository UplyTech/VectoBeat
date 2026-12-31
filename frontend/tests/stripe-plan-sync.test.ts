/** What is paid at Stripe is what counts here: the present state, the plan behind the price, and never two plans for one server. */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import Stripe from "stripe"
import { tierOfSubscription } from "@/lib/stripe-tier"
import { createCheckoutHandlers } from "@/app/api/checkout/route"

process.env.STRIPE_SECRET_KEY ||= "sk_test_placeholder_for_tests"
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test"
const headersModule = require("next/headers") as Record<string, unknown>
const db = require("@/lib/db") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: Stripe }
const { POST } = require("@/app/api/webhooks/stripe/route") as { POST: (req: NextRequest) => Promise<Response> }

const prices: Record<string, string> = { STRIPE_PRICE_STARTER_MONTHLY: "price_s", STRIPE_PRICE_PRO_YEARLY: " price_p ", STRIPE_PRICE_PRO_MONTHLY: "14.99" }
const read = (key: string) => prices[key]
const priced = (id: string, metadata: Record<string, string> = {}, nickname: string | null = null) => ({ metadata, items: { data: [{ price: { id, nickname } }] } })

test("the price says which plan it is, also after a change in the customer portal", () => {
  assert.equal(tierOfSubscription(priced("price_p", { tierId: "starter" }), read), "pro")
  assert.equal(tierOfSubscription(priced("price_s", { tierId: "pro" }), read), "starter")
  assert.equal(tierOfSubscription(priced("price_adhoc", { tierId: "pro" }), read), "pro")
  assert.equal(tierOfSubscription(priced("price_adhoc", {}, "Starter"), read), "Starter")
  assert.equal(tierOfSubscription({ metadata: {} }, read), "starter")
})

const send = async (type: string, object: unknown, now: (id: string) => unknown) => {
  const body = JSON.stringify({ id: "evt_1", object: "event", type, data: { object } })
  const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: "whsec_test" })
  const saved: Array<{ id: string; status: string }> = []
  const before = { headers: headersModule.headers, upsertSubscription: db.upsertSubscription, upsertUserContact: db.upsertUserContact, retrieve: stripe.subscriptions.retrieve }
  headersModule.headers = async () => new Headers({ "stripe-signature": signature })
  db.upsertSubscription = async (row: { id: string; status: string }) => void saved.push({ id: row.id, status: row.status })
  db.upsertUserContact = async () => undefined
  ;(stripe.subscriptions as unknown as Record<string, unknown>).retrieve = async (id: string) => now(id)
  try {
    const res = await POST(new NextRequest(new Request("https://vectobeat.example/api/webhooks/stripe", { method: "POST", body })))
    return { status: res.status, saved }
  } finally {
    headersModule.headers = before.headers
    db.upsertSubscription = before.upsertSubscription
    db.upsertUserContact = before.upsertUserContact
    ;(stripe.subscriptions as unknown as Record<string, unknown>).retrieve = before.retrieve
  }
}
const over = (id: string) => ({ id, status: "canceled", customer: "cus_1", ...priced("price_s", { discordId: "1", guildId: "" }) })

test("a late message does not bring an ended plan back", async () => {
  const late = await send("customer.subscription.updated", { id: "sub_1", status: "active" }, over)
  assert.deepEqual(late, { status: 200, saved: [{ id: "sub_1", status: "canceled" }] })
})

test("an invoice names its subscription in both places Stripe has used", async () => {
  for (const invoice of [{ id: "in_1", subscription: "sub_2" }, { id: "in_1", parent: { subscription_details: { subscription: "sub_2" } } }]) {
    assert.deepEqual((await send("invoice.paid", invoice, over)).saved, [{ id: "sub_2", status: "canceled" }])
  }
  assert.deepEqual(await send("invoice.paid", { id: "in_1" }, over), { status: 200, saved: [] })
})

test("without an answer of Stripe the message fails, so that it comes again", async () => {
  const lost = await send("customer.subscription.updated", { id: "sub_1" }, () => {
    throw new Error("away")
  })
  assert.deepEqual(lost, { status: 500, saved: [] })
})

test("a server with a paid plan gets no second one", async () => {
  const order = async (owner: string) => {
    const handlers = createCheckoutHandlers({
      paymentsOn: () => true,
      verifyUser: async () => ({ valid: true, token: "t", sessionHash: "h", user: { id: "1", guilds: [{ id: "77", name: "Lounge", isAdmin: true }] } }) as never,
      paidPlan: async (guild) => (guild === "77" ? { id: "sub_1", discordId: owner, tier: "starter" } : null),
      ensureCustomer: async () => assert.fail("nothing may be prepared at Stripe"),
    })
    const res = await handlers.POST(new NextRequest(new Request("https://vectobeat.example/api/checkout", { method: "POST", body: JSON.stringify({ tierId: "pro", customerEmail: "mila@example.test", discordId: "1", guildId: "77", ageConfirmed: true, earlyStartConfirmed: true }) })))
    return [res.status, (await res.json()).error]
  }
  assert.deepEqual(await order("1"), [409, "plan_exists"])
  assert.deepEqual(await order("2"), [409, "plan_of_someone_else"])
})

test("a late payment keeps the plan for a while, as § 15 of the terms says", () => {
  const { runningPlan, isRunningStatus, PAYMENT_GRACE_DAYS } = require("@/lib/db") as typeof import("@/lib/db")
  const now = new Date("2027-03-01T00:00:00Z")
  const late = (runningPlan(now).OR as Array<{ status: unknown; updatedAt?: { gt: Date } }>).find((part) => part.status === "past_due")
  assert.equal(late?.updatedAt?.gt.getTime(), now.getTime() - PAYMENT_GRACE_DAYS * 86_400_000)
  // 14 days of Stripe trying again, then 14 days after the reminder.
  assert.ok(PAYMENT_GRACE_DAYS >= 28)
  assert.deepEqual(["active", "trialing", "past_due", "unpaid", "canceled", "incomplete"].map(isRunningStatus), [true, true, true, false, false, false])
})
