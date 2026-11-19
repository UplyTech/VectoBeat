import type Stripe from "stripe"
import { stripe } from "./stripe"
import { getStoredUserProfile, getUserContact, upsertUserContact } from "./db"
import { logError } from "./utils/error-handling"

type EnsureStripeCustomerParams = {
  discordId: string
  phone?: string | null
  name?: string | null
  contact?: { email?: string | null; phone?: string | null; stripeCustomerId?: string | null }
  /**
   * The caller's Discord-verified email; looked up from the profile when
   * omitted. It is the only email a customer gets: an address typed into a
   * form is never stored, so receipts cannot go to someone else's mailbox.
   */
  verifiedEmail?: string | null
}

const normalizeEmail = (value?: string | null) => (typeof value === "string" ? value.trim().toLowerCase() : "")

/**
 * An existing Stripe customer found by email may be linked to this account
 * only when the email is the account's own verified address and the customer
 * is not already linked to another Discord account.
 */
export const mayAdoptStripeCustomer = (
  customer: Pick<Stripe.Customer, "email" | "metadata"> | null | undefined,
  discordId: string,
  verifiedEmail?: string | null,
) => {
  if (!customer) return false
  const verified = normalizeEmail(verifiedEmail)
  if (!verified || normalizeEmail(customer.email) !== verified) return false
  const owner = typeof customer.metadata?.discordId === "string" ? customer.metadata.discordId.trim() : ""
  return !owner || owner === discordId
}

/**
 * Returns the Stripe customer of this Discord account, creating one when
 * needed. Order: the customer already linked to the account, then a customer
 * with the account's verified email (see mayAdoptStripeCustomer), otherwise a
 * new customer. The customer and contact email are only ever the verified email.
 */
export const ensureStripeCustomerForUser = async (params: EnsureStripeCustomerParams) => {
  try {
    const contact = params.contact ?? (await getUserContact(params.discordId))
    if (contact && "stripeCustomerId" in contact && contact.stripeCustomerId) {
      return contact.stripeCustomerId
    }

    const verifiedEmail =
      params.verifiedEmail !== undefined
        ? params.verifiedEmail
        : ((await getStoredUserProfile(params.discordId))?.email ?? null)
    const email = verifiedEmail || undefined
    const phone = params.phone ?? contact?.phone ?? undefined
    const name = params.name ?? undefined

    let customer: Stripe.Customer | null = null
    if (verifiedEmail) {
      const candidates = await stripe.customers.list({ email: verifiedEmail, limit: 10 })
      customer = candidates.data.find((entry) => mayAdoptStripeCustomer(entry, params.discordId, verifiedEmail)) ?? null
    }

    if (!customer) {
      customer = await stripe.customers.create({
        email,
        phone,
        name,
        metadata: { discordId: params.discordId },
      })
    }

    const updatePayload: Stripe.CustomerUpdateParams = {}
    if (phone && phone !== customer.phone) {
      updatePayload.phone = phone
    }
    if (name && name !== customer.name) {
      updatePayload.name = name
    }
    if (customer.metadata?.discordId !== params.discordId) {
      updatePayload.metadata = { discordId: params.discordId }
    }

    if (Object.keys(updatePayload).length > 0) {
      customer = await stripe.customers.update(customer.id, updatePayload)
    }

    await upsertUserContact({
      discordId: params.discordId,
      email: verifiedEmail ?? null,
      phone: customer.phone ?? phone ?? null,
      stripeCustomerId: customer.id,
    })

    return customer.id
  } catch (error) {
    logError("Failed to ensure Stripe customer", error)
    return params.contact?.stripeCustomerId ?? null
  }
}
