import { setting } from "./settings"

type TierInterval = "monthly" | "yearly"
type TierId = "starter" | "pro"

type PriceResolution =
  | { type: "id"; value: string }
  | { type: "amount"; value: number }

const priceOf = (tier: TierId, interval: TierInterval) => (["starter", "pro"].includes(tier) ? setting(`STRIPE_PRICE_${tier.toUpperCase()}_${interval.toUpperCase()}`) : undefined)

const isStripePriceId = (value: string) => /^price_[a-zA-Z0-9]+$/i.test(value.trim())

export const resolveStripePrice = (tierId: string, billingCycle: TierInterval): PriceResolution => {
  const tierKey = tierId as TierId
  const raw = priceOf(tierKey, billingCycle)
  if (!raw) {
    throw new Error(`Missing Stripe price value for tier "${tierId}" (${billingCycle}). Enter it in the Control Panel under Settings, Payments.`)
  }

  if (isStripePriceId(raw)) {
    return { type: "id", value: raw.trim() }
  }

  const normalized = Number(raw)
  if (!Number.isFinite(normalized) || normalized <= 0) {
    throw new Error(
      `Invalid Stripe price value "${raw}" for tier "${tierId}" (${billingCycle}). Provide a price ID or numeric amount.`,
    )
  }

  return { type: "amount", value: normalized }
}
