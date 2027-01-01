import { MEMBERSHIP_TIERS, type MembershipTier } from "./memberships/tiers"

export { PRICE_ON_REQUEST_LABEL, MEMBERSHIP_TIERS } from "./memberships/tiers"
export type { MembershipTier } from "./memberships/tiers"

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
