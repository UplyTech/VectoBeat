/** What Stripe gets for an order. */
import Stripe from "stripe"
import { resolveStripePrice } from "@/lib/stripe-prices"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { checkoutSubmitNotice } from "@/lib/legal/checkout"
import { setting } from "@/lib/settings"
import { stripeLocale } from "./locales"

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")

const normalizedAppUrl = appUrl.replace(/\/$/, "")

type TierConfig = (typeof MEMBERSHIP_TIERS)[MembershipTier]

export const priceOf = (tierConfig: TierConfig, billingCycle: string) =>
  billingCycle === "monthly"
    ? tierConfig.monthlyPrice
    : tierConfig.yearlyPrice && tierConfig.yearlyPrice > 0
      ? tierConfig.yearlyPrice
      : (tierConfig.monthlyPrice ?? 0) * 12

type SessionFacts = {
  tierConfig: TierConfig
  selectedTier: MembershipTier
  billingCycle: "monthly" | "yearly"
  amount: number
  priceResolution: ReturnType<typeof resolveStripePrice>
  discordId: string
  targetGuildId: string
  guildName: string | undefined
  customerEmail: string
  customerName: string | undefined
  customerId: string
  requestLocale: unknown
  successPath: unknown
  cancelPath: unknown
  ageConfirmedAt: string
  normalizedAddress: Stripe.AddressParam | undefined
  hasAddress: boolean
}

/** A fixed price of Stripe when there is one, otherwise the amount itself. */
const lineOf = ({ priceResolution, billingCycle, amount, tierConfig, customerName }: SessionFacts) => {
  const priceId: string | null = priceResolution.type === "id" ? priceResolution.value : null
  const billingInterval: "month" | "year" = billingCycle === "monthly" ? "month" : "year"
  const currency = (setting("STRIPE_DEFAULT_CURRENCY") || "eur").toLowerCase()
  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem =
    priceId && priceId.startsWith("price_")
      ? {
        price: priceId,
        quantity: 1,
        adjustable_quantity: { enabled: false },
      }
      : {
        price_data: {
          currency,
          unit_amount: Math.round(priceResolution.type === "amount" ? priceResolution.value * 100 : amount * 100),
          recurring: {
            interval: billingInterval,
          },
          product_data: {
            name: `${tierConfig.name} (${billingCycle})` + (customerName ? ` — ${customerName}` : ""),
          },
        },
        quantity: 1,
        adjustable_quantity: { enabled: false },
      }

  return lineItem
}

export const checkoutSession = (facts: SessionFacts) => {
  const { tierConfig, selectedTier, billingCycle, discordId, targetGuildId, guildName, customerEmail, customerName } = facts
  const { customerId, successPath, cancelPath, ageConfirmedAt, normalizedAddress, hasAddress } = facts
  const locale = stripeLocale(facts.requestLocale)
  const successUrlPath = typeof successPath === "string" && successPath.startsWith("/") ? successPath : "/success"
  const cancelUrlPath = typeof cancelPath === "string" && cancelPath.startsWith("/") ? cancelPath : "/failed"
  const successUrl = `${normalizedAppUrl}${successUrlPath}?session_id={CHECKOUT_SESSION_ID}`
  const cancelUrl = `${normalizedAppUrl}${cancelUrlPath}?session_id={CHECKOUT_SESSION_ID}`
  const checkoutMetadata = {
    tierId: selectedTier,
    tierName: tierConfig.name,
    billingCycle,
    discordId: discordId || "",
    guildId: targetGuildId,
    guildName: guildName || "",
    customerEmail,
    customerName: customerName || "",
    locale,
    ageConfirmedAt,
    earlyStartConfirmedAt: ageConfirmedAt,
    ...(normalizedAddress?.country ? { billingCountry: normalizedAddress.country } : {}),
  }

  const sessionParams: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    // § 312j Abs. 3 BGB: Stripe's button reads "Abonnieren"/"Subscribe";
    // the free text cannot be set, so custom_text.submit states right above
    // it that the click places an order with obligation to pay.
    submit_type: "subscribe",
    customer: customerId,
    customer_update: {
      // Always allow Stripe to attach/overwrite the address so tax ID collection works for fresh customers.
      address: "auto",
      name: "auto",
      shipping: hasAddress ? "auto" : undefined,
    },
    line_items: [lineOf(facts)],
    subscription_data: {
      description: `${tierConfig.name} (${billingCycle}) for ${guildName || "Discord server"}`,
      metadata: {
        ...checkoutMetadata,
        createdAt: new Date().toISOString(),
      },
    },
    metadata: checkoutMetadata,
    billing_address_collection: "required",
    payment_method_collection: "if_required",
    locale: locale as Stripe.Checkout.SessionCreateParams.Locale,
    allow_promotion_codes: true,
    automatic_tax: {
      enabled: true,
    },
    tax_id_collection: {
      enabled: true,
    },
    custom_text: {
      submit: { message: checkoutSubmitNotice(locale, billingCycle) },
    },
    consent_collection: {
      terms_of_service: "required",
    },
  }

  sessionParams.success_url = successUrl
  sessionParams.cancel_url = cancelUrl

  return sessionParams
}
