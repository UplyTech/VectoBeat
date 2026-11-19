import type Stripe from "stripe"
import { CONFIRMATION_MARKER, sendContractConfirmation } from "./contract-confirmation"
import { scheduleMonthlyAfterFirstYear } from "./yearly-follow-up"

/**
 * Legal duties after a completed subscription checkout, run by the one Stripe
 * webhook handler (app/api/webhooks/stripe/route.ts; /api/stripe/webhook is an
 * alias of it):
 * - § 309 Nr. 9 BGB: yearly plans continue monthly after the first year,
 * - § 312f BGB: contract confirmation with terms and withdrawal notice.
 */
export type StripeForDuties = {
  subscriptions: {
    retrieve: (id: string) => Promise<Stripe.Subscription>
    update: (id: string, params: Stripe.SubscriptionUpdateParams) => Promise<unknown>
  }
  subscriptionSchedules: Parameters<typeof scheduleMonthlyAfterFirstYear>[1]["subscriptionSchedules"]
}

export const subscriptionIdOf = (session: Stripe.Checkout.Session) =>
  typeof session.subscription === "string"
    ? session.subscription
    : (session.subscription as { id?: string } | null)?.id ?? null

export const runCheckoutDuties = async (session: Stripe.Checkout.Session, client: StripeForDuties) => {
  const subscriptionId = subscriptionIdOf(session)
  if (!subscriptionId) return { skipped: true as const }
  const subscription = await client.subscriptions.retrieve(subscriptionId)
  let schedule: unknown = null
  try {
    schedule = await scheduleMonthlyAfterFirstYear(subscription, client)
  } catch (error) {
    console.error("[VectoBeat] Could not schedule the monthly follow-up of a yearly plan:", error)
  }
  let confirmation: unknown = null
  try {
    confirmation = await sendContractConfirmation(session, subscription, {
      markSent: (id, sentAt) => client.subscriptions.update(id, { metadata: { [CONFIRMATION_MARKER]: sentAt } }),
    })
  } catch (error) {
    console.error("[VectoBeat] Could not send the contract confirmation:", error)
  }
  return { skipped: false as const, schedule, confirmation }
}
