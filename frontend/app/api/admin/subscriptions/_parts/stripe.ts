/** Creates a plan that the team entered by hand. */
import { stripe } from "@/lib/stripe"
import { setting } from "@/lib/settings"

const defaultCurrency = () => (setting("STRIPE_DEFAULT_CURRENCY") || "eur").toLowerCase()

export type ManualPlan = { updates: any; normalizedTier: string; guildId: string; stripeCustomerId: string; targetDiscordId: string; createdBy: string; monthlyPrice: number }

/** Creates a subscription at Stripe that the team entered by hand. */
export const createAtStripe = async ({ updates, normalizedTier, guildId, stripeCustomerId, targetDiscordId, createdBy, monthlyPrice }: ManualPlan) => {
  let stripeProductId = updates.stripeProductId
  if (!stripeProductId) {
    const product = await stripe.products.create({
      name: `${normalizedTier.toUpperCase()} — ${updates.name || updates.guildName || guildId}`,
      metadata: {
        tier: normalizedTier,
        guildId,
        source: "admin_portal_manual",
      },
    })
    stripeProductId = product.id
  }

  return stripe.subscriptions.create({
    customer: stripeCustomerId,
    description: `Admin-created ${normalizedTier} subscription for guild ${guildId}`,
    payment_behavior: "default_incomplete",
    payment_settings: { save_default_payment_method: "on_subscription" },
    collection_method: "charge_automatically",
    metadata: {
      discordId: targetDiscordId,
      guildId,
      guildName: updates.name || updates.guildName || "",
      tier: normalizedTier,
      createdBy,
      source: "admin_portal",
    },
    items: [
      {
        price_data: {
          currency: defaultCurrency(),
          unit_amount: Math.round(monthlyPrice * 100),
          recurring: { interval: "month" },
          product: stripeProductId,
        },
      },
    ],
  })
}
