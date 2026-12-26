/**
 * § 309 Nr. 9 BGB: yearly plans continue monthly after the first year. The
 * Stripe client is a stub that records the calls; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import type Stripe from "stripe"
import { FOLLOW_UP_MARKER, scheduleMonthlyAfterFirstYear } from "@/lib/yearly-follow-up"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"
import { terms } from "@/lib/legal/terms"
import { documentText, listOpenPlaceholders } from "@/lib/legal/types"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

const START = 1_795_000_000
const YEAR_END = START + 365 * 86_400

const stubStripe = (options: { failUpdate?: boolean; firstPhase?: Record<string, unknown>; existing?: Record<string, unknown> } = {}) => {
  const calls: { create: unknown[]; update: Array<[string, Stripe.SubscriptionScheduleUpdateParams]>; release: string[] } = {
    create: [],
    update: [],
    release: [],
  }
  return {
    calls,
    client: {
      subscriptionSchedules: {
        create: async (params: Stripe.SubscriptionScheduleCreateParams) => {
          calls.create.push(params)
          return {
            id: "sub_sched_1",
            phases: [{ start_date: START, end_date: YEAR_END, ...options.firstPhase }],
          } as unknown as Stripe.SubscriptionSchedule
        },
        update: async (id: string, params: Stripe.SubscriptionScheduleUpdateParams) => {
          calls.update.push([id, params])
          if (options.failUpdate) throw new Error("stripe update failed")
          return {}
        },
        release: async (id: string) => {
          calls.release.push(id)
          return {}
        },
        retrieve: async (id: string) =>
          ({ id, phases: [{ start_date: START, end_date: YEAR_END }], metadata: {}, ...options.existing }) as unknown as Stripe.SubscriptionSchedule,
      },
    },
  }
}

const tierId = Object.keys(MEMBERSHIP_TIERS).find((key) => key !== "free" && (MEMBERSHIP_TIERS as any)[key].monthlyPrice > 0) as string

const subscription = (interval: "year" | "month", extra: Partial<Stripe.Subscription> = {}) =>
  ({
    id: "sub_1",
    schedule: null,
    metadata: { tierId, billingCycle: interval === "year" ? "yearly" : "monthly" },
    items: {
      data: [{ quantity: 1, price: { id: "price_yearly_1", currency: "eur", product: "prod_1", recurring: { interval } } }],
    },
    ...extra,
  }) as unknown as Stripe.Subscription

test("a yearly plan gets a schedule: first year as paid, then monthly, then released", async () => {
  delete process.env[`STRIPE_PRICE_${tierId.toUpperCase()}_MONTHLY`]
  const { calls, client } = stubStripe()
  const result = await scheduleMonthlyAfterFirstYear(subscription("year"), client)
  assert.deepEqual(result, { scheduled: true, scheduleId: "sub_sched_1" })
  assert.deepEqual(calls.create, [{ from_subscription: "sub_1" }])
  const [id, params] = calls.update[0]
  assert.equal(id, "sub_sched_1")
  assert.equal(params.end_behavior, "release")
  assert.equal(params.proration_behavior, "none")
  const [first, second] = params.phases ?? []
  assert.deepEqual(first.items, [{ price: "price_yearly_1", quantity: 1 }])
  assert.equal(first.start_date, START)
  assert.equal(first.end_date, YEAR_END)
  assert.deepEqual(second.duration, { interval: "month", interval_count: 1 })
  const item = second.items[0]
  if (item.price) {
    assert.match(item.price, /^price_/)
  } else {
    assert.equal(item.price_data?.recurring.interval, "month")
    assert.equal(item.price_data?.product, "prod_1")
    assert.equal(item.price_data?.unit_amount, Math.round((MEMBERSHIP_TIERS as any)[tierId].monthlyPrice * 100))
  }
  assert.equal(second.metadata?.followUp, FOLLOW_UP_MARKER)
})

test("monthly plans and subscriptions that already have our schedule are left alone", async () => {
  const { calls, client } = stubStripe({ existing: { metadata: { followUp: FOLLOW_UP_MARKER } } })
  assert.deepEqual(await scheduleMonthlyAfterFirstYear(subscription("month"), client), { scheduled: false, reason: "not_yearly" })
  assert.deepEqual(
    await scheduleMonthlyAfterFirstYear(subscription("year", { schedule: "sub_sched_old" as any }), client),
    { scheduled: false, reason: "already_scheduled" },
  )
  assert.deepEqual(
    await scheduleMonthlyAfterFirstYear(subscription("year", { metadata: { tierId, followUp: FOLLOW_UP_MARKER } as any }), client),
    { scheduled: false, reason: "already_scheduled" },
  )
  assert.equal(calls.create.length, 0)
  assert.equal(calls.update.length, 0)
})

test("an unknown plan is not scheduled", async () => {
  const { calls, client } = stubStripe()
  const result = await scheduleMonthlyAfterFirstYear(subscription("year", { metadata: { tierId: "nope" } as any }), client)
  assert.deepEqual(result, { scheduled: false, reason: "unknown_tier" })
  assert.equal(calls.create.length, 0)
})

test("the webhook schedules the follow-up after a completed checkout; the terms describe it", () => {
  const webhook = fs.readFileSync(path.join(__dirname, "..", "lib", "stripe-checkout-duties.ts"), "utf8")
  const completed = webhook
  assert.match(completed, /scheduleMonthlyAfterFirstYear\(subscription, client\)/)
  assert.match(documentText(terms.de), /monatlich weiter|monatliche Abrechnung/)
  assert.match(documentText(terms.en), /billed monthly/)
  assert.doesNotMatch(listOpenPlaceholders(terms.de).join(" "), /309/)
  assert.doesNotMatch(listOpenPlaceholders(terms.en).join(" "), /309/)
})

test("security review F5: a failed update releases the schedule and fails, so Stripe retries", async () => {
  const { calls, client } = stubStripe({ failUpdate: true })
  await assert.rejects(scheduleMonthlyAfterFirstYear(subscription("year"), client), /stripe update failed/)
  assert.deepEqual(calls.release, ["sub_sched_1"])
  // The duties pass the error on, so the webhook answers 500.
  const duties = fs.readFileSync(path.join(__dirname, "..", "lib", "stripe-checkout-duties.ts"), "utf8")
  assert.match(duties, /scheduleMonthlyAfterFirstYear\(subscription, client\)/)
  assert.match(duties, /if \(schedule\.status === "rejected"\) throw schedule\.reason/)
  const handler = fs.readFileSync(path.join(__dirname, "..", "app", "api", "webhooks", "stripe", "route.ts"), "utf8")
  assert.match(handler, /status: 500/)
})

test("security review F5: a leftover one-phase schedule is released and rebuilt; a foreign one is kept", async () => {
  const leftover = stubStripe()
  const result = await scheduleMonthlyAfterFirstYear(subscription("year", { schedule: "sub_sched_old" as any }), leftover.client)
  assert.deepEqual(result, { scheduled: true, scheduleId: "sub_sched_1" })
  assert.deepEqual(leftover.calls.release, ["sub_sched_old"])
  assert.equal(leftover.calls.update.length, 1)

  const foreign = stubStripe({ existing: { phases: [{}, {}] } })
  assert.deepEqual(
    await scheduleMonthlyAfterFirstYear(subscription("year", { schedule: "sub_sched_hand" as any }), foreign.client),
    { scheduled: false, reason: "foreign_schedule" },
  )
  assert.equal(foreign.calls.release.length, 0)
  assert.equal(foreign.calls.create.length, 0)
})

test("security review F12: discounts and tax settings of the first year are kept", async () => {
  const { calls, client } = stubStripe({
    firstPhase: {
      discounts: [{ coupon: "co_1", discount: null, promotion_code: null }],
      automatic_tax: { enabled: true },
      default_tax_rates: [{ id: "txr_1" }],
    },
  })
  await scheduleMonthlyAfterFirstYear(subscription("year"), client)
  const [first, second] = calls.update[0][1].phases ?? []
  assert.deepEqual(first.discounts, [{ coupon: "co_1" }])
  assert.deepEqual(first.automatic_tax, { enabled: true })
  assert.deepEqual(first.default_tax_rates, ["txr_1"])
  assert.equal(second.discounts, undefined)
  assert.deepEqual(second.automatic_tax, { enabled: true })
  assert.deepEqual(second.default_tax_rates, ["txr_1"])
})
