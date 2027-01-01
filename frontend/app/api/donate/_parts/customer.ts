/** Who gives, and the address for the receipt. */
import { stripe } from "@/lib/stripe"
import type Stripe from "stripe"

const normalizeCountry = (value?: string | null): string | undefined => {
  if (!value || typeof value !== "string") return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.toUpperCase().slice(0, 2)
}

export const buildAddressFromPrefs = (prefs: any): Stripe.AddressParam | null => {
  const country = normalizeCountry(prefs?.addressCountry || null)
  if (!country) return null
  return {
    country,
    state: prefs?.addressState || undefined,
    city: prefs?.addressCity || undefined,
    line1: prefs?.addressStreet
      ? `${prefs.addressStreet}${prefs.addressHouseNumber ? " " + prefs.addressHouseNumber : ""}`
      : undefined,
    postal_code: prefs?.addressPostalCode || undefined,
  }
}

// Only for signed-in people, so that nobody can fill our Stripe account with customers. Always a fresh one:
// an existing customer found by a typed-in email may belong to someone else, and its name and address must
// not be changed here.
export const createDonationCustomer = async (email: string, name: string, address: Stripe.AddressParam | null) =>
  stripe.customers.create({ email, name: name || undefined, address: address || undefined, metadata: { source: "donation" } })
