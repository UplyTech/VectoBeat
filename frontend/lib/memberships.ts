type TierFeature = {
  name: string
  value?: string
  included: boolean
}

/**
 * The four plans, in display order. A plan without `monthlyPrice` and
 * `yearlyPrice` (Enterprise) is sold on request and never goes through checkout.
 */
export const PRICE_ON_REQUEST_LABEL = "On request"

export const MEMBERSHIP_TIERS = {
  free: {
    name: "Free",
    price: "€0",
    period: "",
    monthlyPrice: 0,
    yearlyPrice: 0,
    description: "For you and your friends",
    tagline: "To get started",
    value: [
      "Music from 5 sources",
      "Up to 100 songs in the queue",
      "Control Panel with statistics",
      "Support, usually within 2 working days",
    ],
    features: [
      { name: "Music sources", value: "5", included: true },
      { name: "Queue", value: "100 songs", included: true },
      { name: "Statistics", included: true },
      { name: "Support answers", value: "Usually within 2 working days", included: true },
      { name: "Own prefix and colours", included: false },
      { name: "Saved playlists", value: "not included", included: false },
      { name: "API and webhooks", included: false },
      { name: "Direct contact with the developer", included: false },
    ] satisfies TierFeature[],
    highlighted: false,
    cta: "Get it on my server",
  },
  starter: {
    name: "Starter",
    price: "€6.99",
    period: "/month",
    monthlyPrice: 6.99,
    yearlyPrice: 69.99,
    description: "For groups that meet every week",
    tagline: "For regulars",
    value: [
      "Everything in Free",
      "Music from 15 sources",
      "Up to 50,000 songs in the queue",
      "Around the clock in the channel",
      "Rules: when this happens, then that",
      "Support, usually within 2 working days, first in line",
    ],
    features: [
      { name: "Music sources", value: "15", included: true },
      { name: "Queue", value: "50,000 songs", included: true },
      { name: "Around the clock", included: true },
      { name: "Rules you write like a sentence", included: true },
      { name: "Support answers", value: "Usually within 2 working days, first in line", included: true },
      { name: "Own prefix and colours", included: true },
      { name: "Saved playlists", value: "50", included: true },
      { name: "API and webhooks", included: false },
      { name: "Direct contact with the developer", included: false },
    ] satisfies TierFeature[],
    highlighted: false,
    cta: "Choose Starter",
  },
  pro: {
    name: "Pro",
    price: "€14.99",
    period: "/month",
    monthlyPrice: 14.99,
    yearlyPrice: 149.99,
    description: "For streams, events and big servers",
    tagline: "Recommended for most servers",
    value: [
      "Everything in Starter",
      "All sources, the full sound",
      "Music on a schedule",
      "Suggestions that fit your history",
      "Several voice channels at the same time",
      "Support answers you first",
    ],
    features: [
      { name: "Music sources", value: "All sources", included: true },
      { name: "Queue", value: "50,000 songs", included: true },
      { name: "Suggestions and automatic actions", included: true },
      { name: "Several voice channels at once", included: true },
      { name: "Support answers", value: "Usually within 2 working days, first in line", included: true },
      { name: "Own prefix and colours", included: true },
      { name: "Saved playlists", value: "Unlimited", included: true },
      { name: "API, webhooks and exports", included: true },
      { name: "Direct contact with the developer", included: false },
    ] satisfies TierFeature[],
    highlighted: true,
    cta: "Choose Pro",
  },
  enterprise: {
    name: "Enterprise",
    price: PRICE_ON_REQUEST_LABEL,
    period: "",
    monthlyPrice: null,
    yearlyPrice: null,
    description: "For several servers and your own brand",
    tagline: "Made to fit",
    value: [
      "Everything in Pro",
      "Direct contact with the developer",
      "Help with moving over and events",
      "Your name, your logo",
      "Papers for data protection",
    ],
    features: [
      { name: "Music sources", value: "All sources", included: true },
      { name: "Queue", value: "50,000 songs", included: true },
      { name: "Help with moving over and events", included: true },
      { name: "Support answers", value: "Usually within 2 working days, first in line", included: true },
      { name: "Your name, your logo", included: true },
      { name: "Papers for data protection", included: true },
      { name: "Direct contact with the developer", included: true },
    ] satisfies TierFeature[],
    highlighted: false,
    cta: "Ask for a price",
  },
}

export type MembershipTier = keyof typeof MEMBERSHIP_TIERS

/** Plans sold before the switch to four plans. Stored rows and Stripe metadata may still carry these ids. */
export const LEGACY_TIER_MAP: Record<string, MembershipTier> = {
  growth: "pro",
  scale: "enterprise",
}

/** Plans a customer can buy without talking to us. */
export const isSelfServiceTier = (tier: MembershipTier) => (MEMBERSHIP_TIERS[tier].monthlyPrice ?? 0) > 0

const MEMBERSHIP_TIER_KEYS = Object.keys(MEMBERSHIP_TIERS) as MembershipTier[]
const MEMBERSHIP_TIER_SET = new Set<MembershipTier>(MEMBERSHIP_TIER_KEYS)

export const isMembershipTier = (value?: string | null): value is MembershipTier => {
  if (typeof value !== "string") {
    return false
  }
  const normalized = value.trim().toLowerCase()
  return MEMBERSHIP_TIER_SET.has(normalized as MembershipTier)
}

const ORDER: MembershipTier[] = ["free", "starter", "pro", "enterprise"]
export const higherTier = (one: MembershipTier, other: MembershipTier): MembershipTier => (ORDER.indexOf(one) >= ORDER.indexOf(other) ? one : other)

export const normalizeTierId = (value?: string | null): MembershipTier => {
  if (!value || typeof value !== "string") {
    return "free"
  }
  const normalized = value.trim().toLowerCase()
  if (isMembershipTier(normalized)) return normalized as MembershipTier
  return Object.hasOwn(LEGACY_TIER_MAP, normalized) ? LEGACY_TIER_MAP[normalized] : "free"
}
