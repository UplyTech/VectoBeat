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
    description: "Perfect for individuals and small communities",
    tagline: "Best for getting started",
    value: [
      "Basic music streaming from 5 sources",
      "Queue management (up to 100 tracks)",
      "Community analytics dashboard",
      "Support desk, reply usually within 2 working days",
    ],
    features: [
      { name: "Streaming sources", value: "5", included: true },
      { name: "Queue management", value: "100 tracks", included: true },
      { name: "Analytics dashboard", included: true },
      { name: "Support response time", value: "Usually within 2 working days", included: true },
      { name: "Custom prefix & branding", included: false },
      { name: "Playlist storage", value: "Redis synced", included: false },
      { name: "API access & integrations", included: false },
      { name: "Dedicated account manager", included: false },
    ] satisfies TierFeature[],
    highlighted: false,
    cta: "Add to Discord",
  },
  starter: {
    name: "Starter",
    price: "€6.99",
    period: "/month",
    monthlyPrice: 6.99,
    yearlyPrice: 69.99,
    description: "For growing communities with advanced needs",
    tagline: "Best for growing communities",
    value: [
      "All Free features",
      "15 streaming sources",
      "Unlimited queue management",
      "Advanced analytics & reports",
      "Support desk, reply usually within 2 working days",
    ],
    features: [
      { name: "Streaming sources", value: "15", included: true },
      { name: "Queue management", value: "Unlimited", included: true },
      { name: "Advanced analytics & reports", included: true },
      { name: "Support response time", value: "Usually within 2 working days", included: true },
      { name: "Custom prefix & branding", included: true },
      { name: "Playlist storage", value: "50+ Redis lists", included: true },
      { name: "API access & integrations", included: false },
      { name: "Dedicated account manager", included: false },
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
    description: "For established communities with premium features",
    tagline: "Recommended for most servers",
    value: [
      "All Starter features",
      "Unlimited everything",
      "Real-time queue synchronization",
      "AI-powered recommendations",
      "Full automation and audit exports",
      "Support requests answered first",
    ],
    features: [
      { name: "Streaming sources", value: "Unlimited", included: true },
      { name: "Queue management", value: "Unlimited", included: true },
      { name: "AI recommendations & full automation", included: true },
      { name: "Support response time", value: "Usually within 2 working days, answered first", included: true },
      { name: "Custom prefix & branding", included: true },
      { name: "Playlist storage", value: "Unlimited Redis lists", included: true },
      { name: "API access, webhooks & audit exports", included: true },
      { name: "Dedicated account manager", included: false },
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
    description: "For regulated industries and large networks",
    tagline: "Mission-critical reliability",
    value: [
      "All Pro features",
      "Concierge desk and success pod",
      "Regional Lavalink routing",
      "Dedicated incident bridge",
      "Full white-label experience",
      "Security & compliance desk",
    ],
    features: [
      { name: "Streaming sources", value: "Unlimited", included: true },
      { name: "Queue management", value: "Unlimited", included: true },
      { name: "Concierge desk & success pod", included: true },
      { name: "Support response time", value: "Usually within 2 working days, answered first", included: true },
      { name: "Custom API & white-label", included: true },
      { name: "Global clusters", value: "EU/US/APAC", included: true },
      { name: "Security compliance pack", included: true },
      { name: "Named TAM & quarterly reviews", included: true },
    ] satisfies TierFeature[],
    highlighted: false,
    cta: "Contact us",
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

export const normalizeTierId = (value?: string | null): MembershipTier => {
  if (!value || typeof value !== "string") {
    return "free"
  }
  const normalized = value.trim().toLowerCase()
  if (isMembershipTier(normalized)) return normalized as MembershipTier
  return Object.hasOwn(LEGACY_TIER_MAP, normalized) ? LEGACY_TIER_MAP[normalized] : "free"
}
