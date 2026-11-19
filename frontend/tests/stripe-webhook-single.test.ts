/**
 * Security review F4: one Stripe webhook handler. The legal duties after a
 * completed checkout run on both URLs. Stripe is a stub; the network is
 * blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import type Stripe from "stripe"
import { runCheckoutDuties } from "@/lib/stripe-checkout-duties"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

const root = path.join(__dirname, "..")

test("the second URL is an alias of the one handler", async () => {
  const alias = fs.readFileSync(path.join(root, "app", "api", "stripe", "webhook", "route.ts"), "utf8")
  assert.match(alias, /export \{ POST \} from "@\/app\/api\/webhooks\/stripe\/route"/)
  assert.doesNotMatch(alias, /constructEvent|switch/)
  /* eslint-disable @typescript-eslint/no-require-imports */
  const a = require("@/app/api/stripe/webhook/route")
  const b = require("@/app/api/webhooks/stripe/route")
  /* eslint-enable @typescript-eslint/no-require-imports */
  assert.equal(a.POST, b.POST)
  const handler = fs.readFileSync(path.join(root, "app", "api", "webhooks", "stripe", "route.ts"), "utf8")
  assert.match(handler, /runCheckoutDuties\(checkoutSession, stripe\)/)
  const docs = fs.readFileSync(path.join(root, "..", "docs", "deployment.md"), "utf8")
  assert.match(docs, /https:\/\/vectobeat\.uplytech\.de\/api\/webhooks\/stripe/)
  assert.match(docs, /Do not register both/)
})

export const stubClient = (subscription: Stripe.Subscription, calls: string[], overrides: Record<string, any> = {}) => ({
  subscriptions: {
    retrieve: async (id: string) => {
      calls.push(`retrieve ${id}`)
      return subscription
    },
    update: async (id: string) => {
      calls.push(`update ${id}`)
      return {}
    },
  },
  subscriptionSchedules: {
    create: async () => {
      calls.push("schedule.create")
      return { id: "sub_sched_1", phases: [{ start_date: 1, end_date: 2 }] } as unknown as Stripe.SubscriptionSchedule
    },
    update: async () => {
      calls.push("schedule.update")
      return {}
    },
    release: async () => {
      calls.push("schedule.release")
      return {}
    },
    ...overrides,
  },
})

test("a completed checkout runs the schedule and the confirmation", async () => {
  const calls: string[] = []
  const subscription = {
    id: "sub_1",
    schedule: null,
    metadata: { tierId: "pro", tierName: "Pro", billingCycle: "yearly" },
    items: { data: [{ quantity: 1, price: { id: "price_y", unit_amount: 14990, currency: "eur", product: "prod_1", recurring: { interval: "year" } } }] },
  } as unknown as Stripe.Subscription
  const session = {
    id: "cs_1",
    mode: "subscription",
    subscription: "sub_1",
    created: 1_795_000_000,
    locale: "de",
    customer_details: { email: "kunde@example.test", name: null },
    metadata: {},
  } as unknown as Stripe.Checkout.Session
  const mails: string[] = []
  const send = async (mail: { to: string }) => {
    mails.push(mail.to)
    return { delivered: true }
  }
  await runCheckoutDuties(session, stubClient(subscription, calls) as any, { claims: null, send: send as any })
  assert.deepEqual(calls.slice(0, 3), ["retrieve sub_1", "schedule.create", "schedule.update"])
  assert.deepEqual(mails, ["kunde@example.test"])
  assert.ok(calls.includes("update sub_1"), "marker set in Stripe")

  // F11: no mail transport -> the duties throw, the webhook answers 500.
  await assert.rejects(
    runCheckoutDuties(session, stubClient({ ...subscription, schedule: null } as any, []) as any, {
      claims: null,
      send: async () => ({ delivered: false, reason: "Transport unavailable" }),
    }),
    /not delivered/,
  )
})

test("review N6: a lasting schedule error does not hold back the contract confirmation", async () => {
  const subscription = {
    id: "sub_1",
    schedule: null,
    metadata: { tierId: "pro", tierName: "Pro", billingCycle: "yearly" },
    items: { data: [{ quantity: 1, price: { id: "price_y", unit_amount: 14990, currency: "eur", product: "prod_1", recurring: { interval: "year" } } }] },
  } as unknown as Stripe.Subscription
  const session = {
    id: "cs_1",
    mode: "subscription",
    subscription: "sub_1",
    created: 1_795_000_000,
    locale: "de",
    customer_details: { email: "kunde@example.test", name: null },
    metadata: {},
  } as unknown as Stripe.Checkout.Session
  const mails: string[] = []
  const send = async (mail: { to: string }) => {
    mails.push(mail.to)
    return { delivered: true }
  }
  const failing = stubClient(subscription, [], {
    create: async () => {
      throw new Error("stripe schedule error")
    },
  })
  await assert.rejects(runCheckoutDuties(session, failing as any, { claims: null, send: send as any }), /stripe schedule error/)
  assert.deepEqual(mails, ["kunde@example.test"], "confirmation sent although the schedule failed")
})

test("review R4: schedule first, then the marker on the same subscription, never at the same time", async () => {
  const subscription = {
    id: "sub_1",
    schedule: null,
    metadata: { tierId: "pro", tierName: "Pro", billingCycle: "yearly" },
    items: { data: [{ quantity: 1, price: { id: "price_y", unit_amount: 14990, currency: "eur", product: "prod_1", recurring: { interval: "year" } } }] },
  } as unknown as Stripe.Subscription
  const session = {
    id: "cs_1",
    mode: "subscription",
    subscription: "sub_1",
    created: 1_795_000_000,
    locale: "de",
    customer_details: { email: "kunde@example.test", name: null },
    metadata: {},
  } as unknown as Stripe.Checkout.Session
  const calls: string[] = []
  let busy = false
  const overlaps: string[] = []
  const slow = (name: string) => async () => {
    // Recorded, not thrown: a failing marker update is only logged.
    if (busy) overlaps.push(name)
    busy = true
    calls.push(name)
    await new Promise((resolve) => setTimeout(resolve, 5))
    busy = false
    return name === "schedule.create" ? ({ id: "sub_sched_1", phases: [{ start_date: 1, end_date: 2 }] } as never) : ({} as never)
  }
  const client = stubClient(subscription, calls, { create: slow("schedule.create"), update: slow("schedule.update") }) as any
  client.subscriptions.update = async (id: string) => {
    await slow(`update ${id}`)()
    return {}
  }
  await runCheckoutDuties(session, client, { claims: null, send: (async () => ({ delivered: true })) as any })
  assert.deepEqual(overlaps, [], "no Stripe call overlaps another")
  assert.ok(calls.indexOf("update sub_1") > calls.indexOf("schedule.update"), "marker after the schedule")
})
