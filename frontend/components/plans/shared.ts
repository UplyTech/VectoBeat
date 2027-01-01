/** What several files here share. */
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"

export type Tier = (typeof MEMBERSHIP_TIERS)[MembershipTier]
