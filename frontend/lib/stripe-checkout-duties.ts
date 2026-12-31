import type Stripe from "stripe"
import { CONFIRMATION_MARKER, sendContractConfirmation, type ConfirmationClaims } from "./contract-confirmation"
import { scheduleMonthlyAfterFirstYear } from "./yearly-follow-up"
import type { sendNotificationEmail } from "./mailer"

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

export const runCheckoutDuties = async (
  session: Stripe.Checkout.Session,
  client: StripeForDuties,
  options: { claims?: ConfirmationClaims | null; send?: typeof sendNotificationEmail } = {},
) => {
  const subscriptionId = subscriptionIdOf(session)
  if (!subscriptionId) return { skipped: true as const }
  const subscription = await client.subscriptions.retrieve(subscriptionId)
  // Review N6: both duties run independently, so a lasting Stripe error at
  // the schedule never holds back the contract confirmation (§ 312f BGB).
  // Review R4: one after the other, not in parallel, so the schedule and the
  // marker update never hit the same subscription at once (lock_timeout).
  const settle = <T>(run: () => Promise<T>): Promise<PromiseSettledResult<T>> =>
    run().then(
      (value) => ({ status: "fulfilled" as const, value }),
      (reason: unknown) => ({ status: "rejected" as const, reason }),
    )
  // F5: a failure is thrown on, the webhook answers 5xx and Stripe retries.
  const schedule = await settle(() => scheduleMonthlyAfterFirstYear(subscription, client))
  // F11: a failed send is thrown on as well; the claim makes the retry safe.
  const confirmation = await settle(() =>
    sendContractConfirmation(session, subscription, {
      markSent: (id, sentAt) => client.subscriptions.update(id, { metadata: { [CONFIRMATION_MARKER]: sentAt } }),
      ...(options.claims !== undefined ? { claims: options.claims } : {}),
      ...(options.send ? { send: options.send } : {}),
    }),
  )
  // After both ran: any failure makes the webhook answer 5xx; on the retry
  // the confirmation is "already_sent" and only the schedule runs again.
  if (schedule.status === "rejected") throw schedule.reason
  if (confirmation.status === "rejected") throw confirmation.reason
  return { skipped: false as const, schedule: schedule.value, confirmation: confirmation.value }
}
