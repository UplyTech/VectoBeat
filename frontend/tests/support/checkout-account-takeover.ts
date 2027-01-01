/** What the tests "checkout-account-takeover" share. */
import test from "node:test"
import https from "node:https"
import http from "node:http"
import { NextRequest } from "next/server"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;

(https as unknown as Record<string, unknown>).request = blocked
;

(http as unknown as Record<string, unknown>).request = blocked
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_placeholder_for_tests"
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_placeholder"
process.env.STRIPE_PRICE_PRO_MONTHLY = "4.99"
process.env.STRIPE_PRICE_PRO_YEARLY = "49.99"

// The checkout flow with sales on; the switch itself: payments-gate.test.ts.
process.env.PAYMENTS_ENABLED = "true"

export const db = require("@/lib/db") as Record<string, unknown>
export const { stripe } = require("@/lib/stripe") as { stripe: any }
export const { createCheckoutHandlers } = require("@/app/api/checkout/route")
export const { mayAdoptStripeCustomer } = require("@/lib/stripe-customers")
export const { syncSubscriptionsFromStripe, subscriptionBelongsTo } = require("@/app/api/subscriptions/route")
export const nextHeaders = require("next/headers") as Record<string, unknown>
export const ATTACKER = "111111111111111111"
export const VICTIM = "999999999999999999"
export const ATTACKER_GUILD = "222222222222222222"
export const VICTIM_GUILD = "888888888888888888"
export const VICTIM_EMAIL = "victim@example.test"
export const ATTACKER_EMAIL = "attacker@example.test"
export const victimCustomer = { id: "cus_victim", email: VICTIM_EMAIL, metadata: { discordId: VICTIM }, phone: null, name: "Victim" }

type Calls = {
  contacts: Array<Record<string, unknown>>
  created: Array<Record<string, unknown>>
  listedEmails: string[]
  upserts: Array<Record<string, unknown>>
}

export const calls: Calls = { contacts: [], created: [], listedEmails: [], upserts: [] }
const originals: Array<[Record<string, unknown>, string, unknown]> = []

export const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  calls.contacts = []
  calls.created = []
  calls.listedEmails = []
  calls.upserts = []
  patch(db, "getUserContact", async () => ({ email: null, phone: null, stripeCustomerId: null }))
  patch(db, "upsertUserContact", async (payload: Record<string, unknown>) => {
    calls.contacts.push(payload)
  })
  patch(db, "getUserPreferences", async () => null)
  patch(db, "getStoredUserProfile", async () => null)
  patch(db, "upsertSubscription", async (payload: Record<string, unknown>) => {
    calls.upserts.push(payload)
    return null
  })
  patch(stripe.customers, "list", async ({ email }: { email: string }) => {
    calls.listedEmails.push(email)
    return { data: email === VICTIM_EMAIL ? [victimCustomer] : [] }
  })
  patch(stripe.customers, "create", async (params: Record<string, unknown>) => {
    calls.created.push(params)
    return { id: "cus_new", email: params.email, metadata: params.metadata, phone: null, name: null }
  })
  patch(stripe.customers, "update", async (id: string, params: Record<string, unknown>) => ({ id, ...params, metadata: params.metadata ?? {} }))
  patch(stripe.checkout.sessions, "create", async () => ({ url: "https://checkout.example.test/session" }))
  patch(stripe.subscriptions, "list", async () => ({
    data: [
      {
        id: "sub_victim",
        status: "active",
        metadata: { discordId: VICTIM, guildId: VICTIM_GUILD, tierId: "pro" },
        items: { data: [{ price: { unit_amount: 1000, recurring: { interval: "month" } } }] },
      },
    ],
  }))
})

test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

// The attacker has a valid session for their own account only.
export const verifyUser = async (request: NextRequest, discordId: string) => {
  const valid = request.headers.get("authorization") === "Bearer attacker-session" && discordId === ATTACKER
  return {
    valid,
    token: valid ? "attacker-session" : null,
    sessionHash: null,
    user: valid
      ? { id: ATTACKER, email: ATTACKER_EMAIL, guilds: [{ id: ATTACKER_GUILD, name: "Mine", isAdmin: true }] }
      : null,
  } as never
}

export const checkout = (body: Record<string, unknown>, session = true) =>
  createCheckoutHandlers({ verifyUser, paidPlan: async () => null }).POST(
    new NextRequest(
      new Request("https://vectobeat.example/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json", ...(session ? { authorization: "Bearer attacker-session" } : {}) },
        body: JSON.stringify({ tierId: "pro", billingCycle: "monthly", ageConfirmed: true, earlyStartConfirmed: true, ...body }),
      }),
    ),
  )

export function orderFormProps(yearly: boolean) {
  const guilds = [{ id: ATTACKER_GUILD, name: "Guild", isAdmin: true }]
  return { tier: "pro", yearly, price: (amount: number) => String(amount).replace(".", ","), session: { id: ATTACKER, email: ATTACKER_EMAIL, guilds }, guilds }
}
