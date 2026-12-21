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
    release: (id: string) => Promise<unknown>
    retrieve?: (id: string) => Promise<Pick<Stripe.SubscriptionSchedule, "id" | "phases" | "metadata">>
  }
}

export type FollowUpResult =
  | { scheduled: true; scheduleId: string }
  | { scheduled: false; reason: "not_yearly" | "already_scheduled" | "foreign_schedule" | "no_price" | "unknown_tier" }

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
  if (subscription.metadata?.followUp === FOLLOW_UP_MARKER) return { scheduled: false, reason: "already_scheduled" }
  const existingId = idOf(subscription.schedule)
  if (existingId) {
    // F5: "already scheduled" only if it is our schedule. A bare schedule
    // with one phase is a leftover of a failed earlier run: release it and
    // start again. Anything else was set up by hand and stays untouched.
    const existing = client.subscriptionSchedules.retrieve ? await client.subscriptionSchedules.retrieve(existingId) : null
    if (existing?.metadata?.followUp === FOLLOW_UP_MARKER) return { scheduled: false, reason: "already_scheduled" }
    if (!existing || existing.phases.length > 1) return { scheduled: false, reason: "foreign_schedule" }
    await client.subscriptionSchedules.release(existingId)
  }
  const tierId = String(subscription.metadata?.tierId || subscription.metadata?.tier || "").toLowerCase()
  if (!(tierId in MEMBERSHIP_TIERS)) return { scheduled: false, reason: "unknown_tier" }
  const monthly = monthlyFollowUpItem(tierId, idOf(item.price.product), item.price.currency || "eur")
  if (!monthly) return { scheduled: false, reason: "no_price" }

  const schedule = await client.subscriptionSchedules.create({ from_subscription: subscription.id })
  const first = schedule.phases[0]
  // F12: keep what Stripe copied from the subscription: discounts of the
  // first year, automatic tax and tax rates (also for the monthly phase).
  const taxOf = (phase: Stripe.SubscriptionSchedule.Phase) => ({
    ...(phase.automatic_tax ? { automatic_tax: { enabled: Boolean(phase.automatic_tax.enabled) } } : {}),
    ...(phase.default_tax_rates?.length ? { default_tax_rates: phase.default_tax_rates.map((rate) => idOf(rate)) } : {}),
  })
  const discounts = (first.discounts ?? [])
    .map((entry) =>
      entry.discount
        ? { discount: idOf(entry.discount) }
        : entry.promotion_code
          ? { promotion_code: idOf(entry.promotion_code) }
          : entry.coupon
            ? { coupon: idOf(entry.coupon) }
            : null,
    )
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
  const tax = taxOf(first)
  try {
    await client.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    proration_behavior: "none",
    metadata: { followUp: FOLLOW_UP_MARKER },
    phases: [
      {
        items: [{ price: item.price.id, quantity: item.quantity ?? 1 }],
        start_date: first.start_date,
        end_date: first.end_date,
        ...tax,
        ...(discounts.length ? { discounts } : {}),
        metadata: { followUp: FOLLOW_UP_MARKER },
      },
      {
        items: [monthly],
        duration: { interval: "month", interval_count: 1 },
        proration_behavior: "none",
        ...tax,
        metadata: { followUp: FOLLOW_UP_MARKER, billingCycle: "monthly" },
      },
    ],
    })
  } catch (error) {
    // F5: never leave a schedule without the monthly phase behind (it would
    // renew yearly again). Release it and fail, so the webhook answers 5xx
    // and Stripe delivers the event again.
    try {
      await client.subscriptionSchedules.release(schedule.id)
    } catch (releaseError) {
      console.error("[VectoBeat] Could not release the incomplete schedule:", schedule.id, releaseError)
    }
    throw error
  }
  return { scheduled: true, scheduleId: schedule.id }
}
