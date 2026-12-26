/**
 * Security review F7: the "Unterstützen" button stays outside the payment
 * gate on purpose (owner decision: voluntary payment, no donation receipt,
 * nothing in return). A completed donation must not unlock any plan or
 * feature. Stripe is a stub; the network is blocked.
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
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_placeholder"
delete process.env.PAYMENTS_ENABLED

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: any }
const nextHeaders = require("next/headers") as Record<string, unknown>
const donate = require("@/app/api/donate/route") as { POST: (req: NextRequest) => Promise<Response> }
const webhook = require("@/app/api/webhooks/stripe/route") as { POST: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const effects: string[] = []
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
const record = (name: string) => async () => {
  effects.push(name)
  return null
}

test.beforeEach(() => {
  effects.length = 0
  for (const name of ["upsertSubscription", "upsertUserContact", "findDiscordIdByStripeCustomerId", "updateSubscriptionById"]) {
    if (name in db) patch(db, name, record(name))
  }
  patch(stripe.subscriptions, "retrieve", record("stripe.subscriptions.retrieve"))
  patch(stripe.subscriptions, "update", record("stripe.subscriptions.update"))
  patch(stripe.subscriptionSchedules, "create", record("stripe.subscriptionSchedules.create"))
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

test("the donation checkout is a one-off payment without plan, account or guild data", async () => {
  let payload: Record<string, any> | null = null
  patch(stripe.customers, "create", async () => ({ id: "cus_donation" }))
  patch(stripe.checkout.sessions, "create", async (params: Record<string, any>) => {
    payload = params
    return { url: "https://checkout.example.test/donation" }
  })
  const res = await donate.POST(
    new NextRequest(
      new Request("https://vectobeat.example/api/donate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount: 5, email: "fan@example.test", discordId: "111111111111111111", tierId: "pro" }),
      }),
    ),
  )
  // Outside the gate: works while PAYMENTS_ENABLED is off.
  assert.equal(res.status, 200)
  assert.ok(payload)
  const session = payload as Record<string, any>
  assert.equal(session.mode, "payment")
  assert.equal(session.subscription_data, undefined)
  assert.equal(session.metadata.category, "donation")
  const metadataText = JSON.stringify([session.metadata, session.payment_intent_data.metadata])
  assert.doesNotMatch(metadataText, /tierId|tier|discordId|guildId|111111111111111111/)
  assert.match(session.line_items[0].price_data.product_data.description, /ohne Gegenleistung, keine Spendenquittung/)
})

test("a completed donation reaches the webhook and changes no subscription", async () => {
  patch(nextHeaders, "headers", async () => new Headers({ "stripe-signature": signature }))
  const event = {
    id: "evt_donation",
    object: "event",
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_donation",
        object: "checkout.session",
        mode: "payment",
        subscription: null,
        metadata: { category: "donation", source: "footer", amountCents: "500" },
        customer: "cus_donation",
      },
    },
  }
  const payload = JSON.stringify(event)
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET })
  const res = await webhook.POST(new NextRequest(new Request("https://vectobeat.example/api/webhooks/stripe", { method: "POST", body: payload })))
  assert.equal(res.status, 200)
  assert.deepEqual(effects, [], "a donation must not create, change or look up a subscription")
})

test("the donate route documents the decision", () => {
  const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "app", "api", "donate", "route.ts"), "utf8")
  assert.match(source, /outside the payment gate on\s+\*\s+purpose/)
  assert.match(source, /unlocks nothing/)
})
