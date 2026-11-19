import type Stripe from "stripe"
import { MEMBERSHIP_TIERS } from "./memberships"
import { resolveStripePrice } from "./stripe-prices"

/**
 * § 309 Nr. 9 BGB / AGB § 7 (3): a yearly plan runs twelve months; after that
 * it must not renew for another year but continue for an indefinite period,
 * cancellable with one month's notice. Stripe renews a yearly subscription
 * yearly by default, so right after the order a Subscription Schedule is put
 * on it: phase 1 is the paid first year, phase 2 one month of the monthly
 * price of the same plan, then the schedule releases the subscription, which
 * keeps running monthly. Monthly billing means no fee is paid in advance for
 * more than a month; a cancellation with one month's notice ends at a period
 * end, and an end inside a period is refunded pro rata (AGB § 7 (3)).
 */

export const FOLLOW_UP_MARKER = "monthly_after_first_year"

type StripeLike = {
  subscriptionSchedules: {
    create: (params: Stripe.SubscriptionScheduleCreateParams) => Promise<Pick<Stripe.SubscriptionSchedule, "id" | "phases">>
    update: (id: string, params: Stripe.SubscriptionScheduleUpdateParams) => Promise<unknown>
  }
}

export type FollowUpResult =
  | { scheduled: true; scheduleId: string }
  | { scheduled: false; reason: "not_yearly" | "already_scheduled" | "no_price" | "unknown_tier" }

const idOf = (value: unknown) =>
  typeof value === "string" ? value : value && typeof value === "object" && "id" in value ? String((value as { id: unknown }).id) : ""

/** Item of the monthly phase: the configured monthly Stripe price, otherwise the monthly amount on the same product. */
export const monthlyFollowUpItem = (
  tierId: string,
  product: string,
  currency: string,
): Stripe.SubscriptionScheduleUpdateParams.Phase.Item | null => {
  let resolution: ReturnType<typeof resolveStripePrice> | null = null
  try {
    resolution = resolveStripePrice(tierId, "monthly")
  } catch {
    // No STRIPE_PRICE_* for this plan: fall back to the plan's monthly price.
  }
  if (resolution?.type === "id" && resolution.value.startsWith("price_")) {
    return { price: resolution.value, quantity: 1 }
  }
  const tier = MEMBERSHIP_TIERS[tierId as keyof typeof MEMBERSHIP_TIERS]
  const amount = resolution?.type === "amount" ? resolution.value : tier?.monthlyPrice
  if (!amount || !product) return null
  return {
    price_data: { currency, product, unit_amount: Math.round(amount * 100), recurring: { interval: "month" } },
    quantity: 1,
  }
}

export const scheduleMonthlyAfterFirstYear = async (
  subscription: Stripe.Subscription,
  client: StripeLike,
): Promise<FollowUpResult> => {
  const item = subscription.items?.data?.[0]
  if (item?.price?.recurring?.interval !== "year") return { scheduled: false, reason: "not_yearly" }
  if (subscription.schedule || subscription.metadata?.followUp === FOLLOW_UP_MARKER) {
    return { scheduled: false, reason: "already_scheduled" }
  }
  const tierId = String(subscription.metadata?.tierId || subscription.metadata?.tier || "").toLowerCase()
  if (!(tierId in MEMBERSHIP_TIERS)) return { scheduled: false, reason: "unknown_tier" }
  const monthly = monthlyFollowUpItem(tierId, idOf(item.price.product), item.price.currency || "eur")
  if (!monthly) return { scheduled: false, reason: "no_price" }

  const schedule = await client.subscriptionSchedules.create({ from_subscription: subscription.id })
  const first = schedule.phases[0]
  await client.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    proration_behavior: "none",
    metadata: { followUp: FOLLOW_UP_MARKER },
    phases: [
      {
        items: [{ price: item.price.id, quantity: item.quantity ?? 1 }],
        start_date: first.start_date,
        end_date: first.end_date,
        metadata: { followUp: FOLLOW_UP_MARKER },
      },
      {
        items: [monthly],
        duration: { interval: "month", interval_count: 1 },
        proration_behavior: "none",
        metadata: { followUp: FOLLOW_UP_MARKER, billingCycle: "monthly" },
      },
    ],
  })
  return { scheduled: true, scheduleId: schedule.id }
}
