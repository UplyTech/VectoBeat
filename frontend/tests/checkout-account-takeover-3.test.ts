import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import {
  patch, nextHeaders, ATTACKER, ATTACKER_GUILD, VICTIM_EMAIL, stripe, calls, VICTIM, ATTACKER_EMAIL,
  createCheckoutHandlers, verifyUser,
} from "./support/checkout-account-takeover"

test("step 3: the Stripe webhook does not copy the checkout email into the contact", async () => {
  patch(nextHeaders, "headers", async () => new Headers({ "stripe-signature": signature }))
  const event = {
    id: "evt_test",
    object: "event",
    type: "customer.subscription.updated",
    data: {
      object: {
        id: "sub_attacker",
        object: "subscription",
        customer: "cus_new",
        status: "active",
        metadata: { discordId: ATTACKER, guildId: ATTACKER_GUILD, customerEmail: VICTIM_EMAIL, customerPhone: "+49 170 0000000", tierId: "pro" },
        customer_details: { phone: "+49 170 0000000" },
        items: { data: [{ price: { unit_amount: 1000, recurring: { interval: "month" } } }] },
      },
    },
  }
  patch(stripe.subscriptions, "retrieve", async () => event.data.object)
  const payload = JSON.stringify(event)
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET })
   
  const { POST } = require("@/app/api/webhooks/stripe/route")
  const res = await POST(new NextRequest(new Request("https://vectobeat.example/api/webhooks/stripe", { method: "POST", body: payload })))
  assert.equal(res.status, 200)
  assert.ok(calls.contacts.length > 0, "the webhook did not record the contact")
  for (const contact of calls.contacts) {
    assert.equal(contact.email, undefined)
    // Issue #55: no phone number from Stripe either.
    assert.equal(contact.phone, undefined)
  }
})

test("checkout GET shows a session's name, email and plan only to the account that started it", async () => {
  patch(stripe.checkout.sessions, "retrieve", async (id: string) => ({
    id,
    status: "complete",
    metadata: { discordId: id === "cs_victim" ? VICTIM : ATTACKER },
    customer_details: { email: id === "cs_victim" ? VICTIM_EMAIL : ATTACKER_EMAIL, name: "x" },
    subscription: null,
  }))
  const get = (id: string, session = true) =>
    createCheckoutHandlers({ verifyUser }).GET(
      new NextRequest(
        new Request(`https://vectobeat.example/api/checkout?session_id=${id}`, {
          headers: session ? { authorization: "Bearer attacker-session" } : {},
        }),
      ),
    )
  assert.equal((await get("cs_victim")).status, 404)
  assert.equal((await get("cs_attacker", false)).status, 404)
  const own = await get("cs_attacker")
  assert.equal(own.status, 200)
  assert.equal((await own.json()).customerEmail, ATTACKER_EMAIL)
})
