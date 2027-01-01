import type Stripe from "stripe"
import { sendNotificationEmail } from "./mailer"
import { getPrismaClient } from "./prisma"
import { CONFIRMATION_MARKER } from "./contract-confirmation/legal-text"
import { orderFromCheckout, buildContractConfirmation } from "./contract-confirmation/order"

export { CONFIRMATION_MARKER, legalPlainText } from "./contract-confirmation/legal-text"
export { buildContractConfirmation, orderFromCheckout } from "./contract-confirmation/order"
export type { OrderDetails } from "./contract-confirmation/order"

/**
 * F11: atomic once-only claim per subscription in contract_confirmations.
 * `claim` is true only for the one delivery that inserted the row; a claim
 * older than CLAIM_STALE_MS without sent_at (process died mid-send) may be
 * taken over.
 */
export type ConfirmationClaims = {
  claim: (subscriptionId: string, now: Date) => Promise<"claimed" | "already_sent" | "in_progress">
  release: (subscriptionId: string) => Promise<unknown>
  markSent: (subscriptionId: string, now: Date) => Promise<unknown>
}

export const CLAIM_STALE_MS = 15 * 60 * 1000

const isUniqueViolation = (error: unknown) => (error as { code?: string } | null)?.code === "P2002"

export const prismaConfirmationClaims = (db: Record<string, any>): ConfirmationClaims => ({
  claim: async (subscriptionId, now) => {
    try {
      await db.contractConfirmation.create({ data: { subscriptionId, claimedAt: now } })
      return "claimed"
    } catch (error) {
      if (!isUniqueViolation(error)) throw error
    }
    const row = await db.contractConfirmation.findUnique({ where: { subscriptionId } })
    if (row?.sentAt) return "already_sent"
    // Take over a stale claim; updateMany with the old time is atomic.
    const taken = await db.contractConfirmation.updateMany({
      where: { subscriptionId, sentAt: null, claimedAt: { lt: new Date(now.getTime() - CLAIM_STALE_MS) } },
      data: { claimedAt: now },
    })
    return taken.count === 1 ? "claimed" : "in_progress"
  },
  release: (subscriptionId) => db.contractConfirmation.deleteMany({ where: { subscriptionId, sentAt: null } }),
  markSent: (subscriptionId, now) => db.contractConfirmation.update({ where: { subscriptionId }, data: { sentAt: now } }),
})

export class ConfirmationSendError extends Error {}

const MARK_ATTEMPTS = 3

/**
 * Review N6: the mail is out; a failing markSent must not make the webhook
 * answer 500, or a retry after CLAIM_STALE_MS would send the mail again.
 * Try a few times, then log; the Stripe marker set next still guards.
 */
const markSentWithRetry = async (claims: ConfirmationClaims, subscriptionId: string, now: Date) => {
  for (let attempt = 1; attempt <= MARK_ATTEMPTS; attempt += 1) {
    try {
      await claims.markSent(subscriptionId, now)
      return true
    } catch (error) {
      if (attempt === MARK_ATTEMPTS) console.error("[VectoBeat] Could not mark the contract confirmation as sent:", error)
    }
  }
  return false
}

type Deps = {
  send?: typeof sendNotificationEmail
  /** Stripe metadata marker, kept as a visible hint in the dashboard. */
  markSent: (subscriptionId: string, sentAt: string) => Promise<unknown>
  claims?: ConfirmationClaims | null
  now?: Date
}

/** Sends the confirmation once per subscription; Stripe may deliver the event more than once. */
export const sendContractConfirmation = async (
  session: Stripe.Checkout.Session,
  subscription: Stripe.Subscription,
  deps: Deps,
): Promise<"sent" | "already_sent" | "in_progress" | "no_email"> => {
  if (subscription.metadata?.[CONFIRMATION_MARKER]) return "already_sent"
  const order = orderFromCheckout(session, subscription)
  if (!order) return "no_email"
  const now = deps.now ?? new Date()
  let claims = deps.claims
  if (claims === undefined) {
    const db = getPrismaClient() as unknown as Record<string, any> | null
    // Without the generated model (prisma generate not run) there is no
    // claim table; then only the Stripe marker guards against a second mail.
    claims = db?.contractConfirmation ? prismaConfirmationClaims(db) : null
    if (!claims) console.warn("[VectoBeat] contract_confirmations unavailable; confirmation is not claimed atomically")
  }
  if (claims) {
    const state = await claims.claim(subscription.id, now)
    if (state !== "claimed") return state
  }
  const send = deps.send ?? sendNotificationEmail
  const result = await send(buildContractConfirmation(order))
  if (!result?.delivered) {
    // F11: free the claim and fail; the webhook answers 500 and Stripe
    // delivers the event again (retries for up to three days).
    if (claims) await claims.release(subscription.id)
    throw new ConfirmationSendError(`contract confirmation not delivered: ${result?.reason ?? "unknown"}`)
  }
  if (claims) await markSentWithRetry(claims, subscription.id, now)
  try {
    await deps.markSent(subscription.id, now.toISOString())
  } catch (error) {
    console.error("[VectoBeat] Could not mark the confirmation in Stripe:", error)
  }
  return "sent"
}
