import { NextResponse } from "next/server"
import { getUserSubscriptions } from "./db"

/**
 * Server-side switch for selling paid plans (owner decision 19.11.2026,
 * issue #80): off until the company data in the UplyTech API is complete.
 * Only `PAYMENTS_ENABLED=true` (or `1`) turns it on; anything else, also a
 * missing variable, keeps it off. Running subscriptions are not touched:
 * Stripe keeps billing them and their owners keep the customer portal.
 */
export const paymentsEnabled = (env: Record<string, string | undefined> = process.env) => {
  const value = env.PAYMENTS_ENABLED?.trim().toLowerCase()
  return value === "true" || value === "1"
}

export const PAYMENTS_DISABLED_ERROR = "payments_disabled"

export const paymentsDisabledResponse = () =>
  NextResponse.json({ error: PAYMENTS_DISABLED_ERROR }, { status: 503, headers: { "Retry-After": "86400" } })

/**
 * The customer portal while sales are off: only for accounts that already
 * have a subscription, so they can still change the payment method or
 * cancel (§ 312k BGB). Everyone else gets `payments_disabled`.
 */
export const portalAllowed = async (discordId: string, env: Record<string, string | undefined> = process.env) => {
  if (paymentsEnabled(env)) return true
  const subscriptions = await getUserSubscriptions(discordId)
  return Array.isArray(subscriptions) && subscriptions.length > 0
}
