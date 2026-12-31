import { NextResponse } from "next/server"
import type Stripe from "stripe"
import { getUserSubscriptions } from "./db"
import { centralSales } from "./uplytech/company"
import { settingsEnv } from "./settings"

/**
 * Server-side switch for selling paid plans (owner decision 19.11.2026,
 * issue #80): off until the company data in the UplyTech API is complete.
 * Only `PAYMENTS_ENABLED=true` (or `1`) turns it on; anything else, also a
 * missing variable, keeps it off. Running subscriptions are not touched:
 * Stripe keeps billing them and their owners keep the customer portal.
 * Only while the variable is empty and UPLYTECH_SALES is on does the
 * UplyTech API decide (lib/uplytech/company.ts).
 */
export const paymentsEnabled = (env: Record<string, string | undefined> = settingsEnv()) => {
  const value = env.PAYMENTS_ENABLED?.trim().toLowerCase()
  if (!value) return centralSales(env)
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
/**
 * Subscription states that keep the portal while sales are off (security
 * review F6, owner decision 19.11.2026): running plans and plans with a
 * failed payment, so the customer can change the card or cancel. New
 * subscriptions stay blocked (no plan changes in the portal, see below).
 */
export const PORTAL_STATUSES = new Set(["active", "trialing", "past_due", "unpaid"])

export const portalAllowed = async (discordId: string, env: Record<string, string | undefined> = settingsEnv()) => {
  if (paymentsEnabled(env)) return true
  const subscriptions = await getUserSubscriptions(discordId)
  return (
    Array.isArray(subscriptions) &&
    subscriptions.some((subscription) => PORTAL_STATUSES.has(String((subscription as { status?: unknown })?.status ?? "")))
  )
}

/**
 * Portal configuration while sales are off (security review F6): payment
 * method, invoices and cancellation stay, plan changes are switched off so
 * nobody can buy an upgrade through the portal. Looked up in Stripe by its
 * metadata and created only if missing (review N7a: no new configuration per
 * process start); with PAYMENTS_ENABLED the default configuration of the
 * Stripe account applies. Bump RESTRICTED_PORTAL_VERSION when the features
 * change, so a new configuration is made.
 */
export const RESTRICTED_PORTAL_FEATURES = {
  customer_update: { enabled: false },
  invoice_history: { enabled: true },
  payment_method_update: { enabled: true },
  subscription_cancel: { enabled: true, mode: "at_period_end" },
  subscription_update: { enabled: false },
} as const

export const RESTRICTED_PORTAL_VERSION = "2"

type PortalConfigClient = {
  billingPortal: {
    configurations: {
      list: (params: { active: boolean; limit: number }) => Promise<{ data: Array<{ id: string; metadata?: Record<string, string> | null }> }>
      create: (params: Stripe.BillingPortal.ConfigurationCreateParams) => Promise<{ id: string }>
    }
  }
}

const findOrCreateRestricted = async (client: PortalConfigClient) => {
  const existing = await client.billingPortal.configurations.list({ active: true, limit: 100 })
  const match = existing.data.find(
    (configuration) =>
      configuration.metadata?.vectobeat === "payments_disabled" && configuration.metadata?.version === RESTRICTED_PORTAL_VERSION,
  )
  if (match) return match.id
  const created = await client.billingPortal.configurations.create({
    features: RESTRICTED_PORTAL_FEATURES as unknown as Stripe.BillingPortal.ConfigurationCreateParams.Features,
    metadata: { vectobeat: "payments_disabled", version: RESTRICTED_PORTAL_VERSION },
  })
  return created.id
}

let restrictedConfiguration: Promise<string> | null = null
/** The configuration belongs to one Stripe account, so a new key looks it up again. */
let madeWith: string | undefined

export const resetPortalConfigurationCache = () => {
  restrictedConfiguration = null
}

export const portalConfigurationFor = async (
  client: PortalConfigClient,
  env: Record<string, string | undefined> = settingsEnv(),
): Promise<{ configuration?: string }> => {
  if (paymentsEnabled(env)) return {}
  if (!restrictedConfiguration || madeWith !== env.STRIPE_SECRET_KEY) {
    madeWith = env.STRIPE_SECRET_KEY
    restrictedConfiguration = findOrCreateRestricted(client)
    restrictedConfiguration.catch(() => {
      restrictedConfiguration = null
    })
  }
  return { configuration: await restrictedConfiguration }
}
