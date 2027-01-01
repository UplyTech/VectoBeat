/** What the tests "yearly-follow-up" share. */
import type Stripe from "stripe"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

export const START = 1_795_000_000
export const YEAR_END = START + 365 * 86_400

export const stubStripe = (options: { failUpdate?: boolean; firstPhase?: Record<string, unknown>; existing?: Record<string, unknown> } = {}) => {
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

export const tierId = Object.keys(MEMBERSHIP_TIERS).find((key) => key !== "free" && (MEMBERSHIP_TIERS as any)[key].monthlyPrice > 0) as string

export const subscription = (interval: "year" | "month", extra: Partial<Stripe.Subscription> = {}) =>
  ({
    id: "sub_1",
    schedule: null,
    metadata: { tierId, billingCycle: interval === "year" ? "yearly" : "monthly" },
    items: {
      data: [{ quantity: 1, price: { id: "price_yearly_1", currency: "eur", product: "prod_1", recurring: { interval } } }],
    },
    ...extra,
  }) as unknown as Stripe.Subscription
