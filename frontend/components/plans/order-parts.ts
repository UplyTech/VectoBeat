/** What an order needs to know. */
import { checkoutTermsNotice } from "@/lib/legal/checkout"
import type { MembershipTier } from "@/lib/memberships"

export type SessionGuild = { id: string; name: string; isAdmin?: boolean }

export type SessionData = {
  authenticated?: boolean
  id: string
  email?: string | null
  displayName?: string | null
  username?: string | null
  guilds?: SessionGuild[]
  tiers?: string[]
}

/** One plan stands out, the others stay calm. */
export const PAPER = {
  free: "bg-card",
  starter: "bg-card",
  pro: "on-orange bg-[#ff8a1e] text-[#1a0b02] [--border:#1a0b0250] [--foreground:#1a0b02] [--primary:#1a0b02] lg:-my-4 lg:py-10",
  enterprise: "bg-card",
} as const satisfies Record<MembershipTier, string>

export const EMAIL = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/

export const TERMS_NOTICE = {
  monthly: { en: checkoutTermsNotice("en", "monthly"), de: checkoutTermsNotice("de", "monthly") },
  yearly: { en: checkoutTermsNotice("en", "yearly"), de: checkoutTermsNotice("de", "yearly") },
}

export const storedToken = () => {
  try {
    return window.localStorage.getItem("discord_token")
  } catch {
    return null
  }
}

export const authHeaders = (token: string | null): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {})
