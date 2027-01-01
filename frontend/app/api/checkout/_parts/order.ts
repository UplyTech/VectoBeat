/** Whether an order can be taken at all. */
import { isMembershipTier, isSelfServiceTier, type MembershipTier } from "@/lib/memberships"

export const normalizeCountry = (value?: string | null): string | undefined => {
  if (!value || typeof value !== "string") return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.toUpperCase().slice(0, 2)
}

/** What is wrong with an order before anybody is asked who sent it. */
export const orderProblem = ({ tierId, billingCycle, customerEmail }: { tierId: unknown; billingCycle: unknown; customerEmail: unknown }) => {
  if (!tierId || typeof tierId !== "string") return "Missing or invalid tierId"
  if (!isMembershipTier(tierId)) return "Unknown tier selected"
  if (!isSelfServiceTier(tierId.trim().toLowerCase() as MembershipTier)) return "tier_not_self_service"
  if (!["monthly", "yearly"].includes(String(billingCycle))) return "Invalid billing cycle"
  if (!customerEmail || typeof customerEmail !== "string") return "Missing customer email"
  return null
}
