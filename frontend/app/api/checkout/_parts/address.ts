/** The address of an invoice. */
import Stripe from "stripe"
import { getUserPreferences } from "@/lib/db"
import { normalizeCountry } from "./order"

export const addressFromForm = (billingAddress: any) => {
  const normalizedCountry = normalizeCountry(billingAddress?.country as string | undefined)
  const normalizedAddress: Stripe.AddressParam | undefined = billingAddress
    ? {
      country: normalizedCountry,
      state: typeof billingAddress.state === "string" ? billingAddress.state.trim() : undefined,
      city: typeof billingAddress.city === "string" ? billingAddress.city.trim() : undefined,
      line1: typeof billingAddress.line1 === "string" ? billingAddress.line1.trim() : undefined,
      line2: typeof (billingAddress as any).line2 === "string" ? (billingAddress as any).line2.trim() : undefined,
      postal_code:
        typeof (billingAddress as any).postalCode === "string"
          ? (billingAddress as any).postalCode.trim()
          : typeof (billingAddress as any).postal_code === "string"
            ? (billingAddress as any).postal_code.trim()
            : undefined,
    }
    : undefined

  return normalizedAddress
}

export const addressFromPreferences = (preferences: Awaited<ReturnType<typeof getUserPreferences>>) => {
  const preferenceCountry = normalizeCountry(preferences?.addressCountry || null)
  const preferenceAddress: Stripe.AddressParam | undefined =
    preferenceCountry
      ? {
        country: preferenceCountry,
        state: preferences?.addressState || undefined,
        city: preferences?.addressCity || undefined,
        line1: preferences?.addressStreet
          ? `${preferences.addressStreet}${preferences.addressHouseNumber ? " " + preferences.addressHouseNumber : ""}`
          : undefined,
        postal_code: preferences?.addressPostalCode || undefined,
      }
      : undefined

  return preferenceAddress
}
