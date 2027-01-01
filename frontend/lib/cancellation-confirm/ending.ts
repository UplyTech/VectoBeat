/** Ends plans at Stripe. */
import { periodEnd } from "../stripe-period"
import { logError } from "../utils/error-handling"
import { FOLLOW_UP_MARKER } from "../yearly-follow-up"
import { CANCELLABLE, idOf, planOf, type ConfirmStripe, type Ended } from "./parts"

/**
 * Step after the link "Kündigung zum Laufzeitende bestätigen" (owner decision
 * 19.11.2026). The link only opens a page with a button; this runs on the
 * POST of that button (mail scanners fetch links, automatic review). The
 * token is used once: the first POST sets confirmed_at atomically.
 *
 * Every active or trialing subscription whose Stripe customer email or
 * account email (user_contacts) matches the address of the declaration gets
 * cancel_at_period_end. A yearly plan with our follow-up schedule is released
 * first, Stripe does not allow the change while a schedule manages it. The
 * address and a different account address get the end date per plan. The
 * answer is the same whether something matched or not (no enumeration).
 */

/** Ends every running plan of these customers. One failure does not stop the rest. */
export const endAtStripe = async (customers: string[], skipped: string[], db: Record<string, any>, stripe: ConfirmStripe) => {
  const ended: Ended[] = []
  const failed: string[] = [...skipped]
  const accountAddresses = new Set<string>()
  for (const customer of customers) {
    try {
      const contact = await db.userContact.findFirst({ where: { stripeCustomerId: customer } })
      if (contact?.email) accountAddresses.add(String(contact.email).toLowerCase())
      const subscriptions = await stripe.subscriptions.list({ customer, status: "all", limit: 100 })
      for (const subscription of subscriptions.data) {
        if (!CANCELLABLE.has(subscription.status)) continue
        try {
          const schedule = idOf(subscription.schedule)
          if (schedule) {
            // N3: release only our own follow-up schedule (yearly plan to
            // monthly); a foreign one (e.g. set up by support) stays and the
            // case goes to support, nothing is cancelled automatically.
            const expanded = typeof subscription.schedule === "object" ? (subscription.schedule as { metadata?: Record<string, string> | null }) : null
            const metadata = expanded?.metadata ?? (await stripe.subscriptionSchedules.retrieve(schedule)).metadata
            if (metadata?.followUp !== FOLLOW_UP_MARKER) {
              failed.push(`${subscription.id} (fremder Schedule ${schedule}, nicht gekündigt)`)
              continue
            }
            await stripe.subscriptionSchedules.release(schedule)
          }
          if (!subscription.cancel_at_period_end) await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: true })
          ended.push({ subscriptionId: subscription.id, plan: planOf(subscription), endsAt: periodEnd(subscription) })
        } catch (error) {
          failed.push(subscription.id)
          logError("[VectoBeat] Could not cancel a subscription after confirmation:", error)
        }
      }
    } catch (error) {
      failed.push(customer)
      logError("[VectoBeat] Could not list subscriptions after confirmation:", error)
    }
  }
  return { ended, failed, accountAddresses }
}
