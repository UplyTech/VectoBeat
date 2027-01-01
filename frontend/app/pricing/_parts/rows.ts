/** What the plans have in common and what not. */
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"

export const TIERS = Object.keys(MEMBERSHIP_TIERS) as MembershipTier[]

/** The only plan comparison on the site. */
export const COMPARISON_ROWS: Array<{ feature: string; tiers: Record<MembershipTier, string | boolean> }> = [
  {
    feature: "Music sources",
    tiers: { free: "5 sources", starter: "15 sources", pro: "All sources", enterprise: "All sources" },
  },
  {
    feature: "Queue length",
    tiers: { free: "100 songs", starter: "50,000 songs", pro: "50,000 songs", enterprise: "50,000 songs" },
  },
  {
    feature: "Longest song",
    tiers: { free: "10 minutes", starter: "12 minutes", pro: "No limit", enterprise: "No limit" },
  },
  {
    feature: "Sound",
    tiers: { free: "Soft, with less treble", starter: "Soft, with less treble", pro: "Full, with all the treble", enterprise: "Full, with all the treble" },
  },
  {
    feature: "Saved playlists",
    tiers: { free: false, starter: "50", pro: "Unlimited", enterprise: "Unlimited" },
  },
  {
    feature: "Automatic actions and suggestions",
    tiers: { free: "Manual", starter: "Manual", pro: "All of it", enterprise: "Set up with you" },
  },
  {
    feature: "Analytics and exports",
    tiers: { free: "Server totals", starter: "Per server", pro: "API, CSV and JSON export", enterprise: "Made to fit" },
  },
  {
    feature: "Own prefix and colours",
    tiers: { free: false, starter: true, pro: true, enterprise: true },
  },
  {
    feature: "API access",
    tiers: { free: false, starter: false, pro: true, enterprise: true },
  },
  {
    feature: "Your own name and logo",
    tiers: { free: false, starter: false, pro: false, enterprise: true },
  },
  {
    feature: "Support answers you first",
    tiers: { free: false, starter: true, pro: true, enterprise: true },
  },
]
