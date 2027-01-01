/** What the tests "stripe-webhook-single" share. */
import path from "node:path"
import type Stripe from "stripe"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

export const root = path.join(__dirname, "..", "..")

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
