/** Starts an order. */
import { stripe } from "@/lib/stripe"
import { resolveStripePrice } from "@/lib/stripe-prices"
import { NextResponse, type NextRequest } from "next/server"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { upsertUserContact, getUserPreferences } from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { ensureStripeCustomerForUser } from "@/lib/stripe-customers"
import { logError } from "@/lib/utils/error-handling"
import { paymentsDisabledResponse } from "@/lib/payments"
import { paidPlanOf } from "@/lib/stripe-tier"
import { orderProblem } from "./order"
import { priceOf, checkoutSession } from "./session"
import { addressFromForm, addressFromPreferences } from "./address"

export type CheckoutDeps = {
  verifyUser?: typeof verifyRequestForUser
  ensureCustomer?: typeof ensureStripeCustomerForUser
  paymentsOn?: () => boolean
  paidPlan?: typeof paidPlanOf
}

export const startCheckout = ({ verifyUser, ensureCustomer, paymentsOn, paidPlan }: Required<CheckoutDeps>) => async (request: NextRequest) => {
  try {
    const body = await request.json()
    const {
      tierId,
      billingCycle = "monthly",
      customerEmail,
      discordId: claimedDiscordId,
      guildId,
      guildName,
      customerName,
      billingAddress,
      locale: requestLocale,
      successPath,
      cancelPath,
      ageConfirmed,
      earlyStartConfirmed,
    } = body

    const refused = orderProblem({ tierId, billingCycle, customerEmail })
    if (refused) return NextResponse.json({ error: refused }, { status: 400 })
    const selectedTier = tierId.trim().toLowerCase() as MembershipTier

    // A checkout always belongs to the signed-in account: the discordId must
    // carry a valid session or user key, and the guild must be one the caller
    // administers on Discord.
    if (typeof claimedDiscordId !== "string" || !claimedDiscordId.trim()) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    }
    const auth = await verifyUser(request, claimedDiscordId.trim())
    if (!auth.valid) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    }
    const discordId = claimedDiscordId.trim()
    // Paid plans are switched off on the server until #80 is done; no Stripe session is created.
    if (!paymentsOn()) {
      return paymentsDisabledResponse()
    }
    if (typeof guildId === "string" && guildId.length > 0) {
      const ownGuild = (auth.user?.guilds ?? []).find((guild) => guild.id === guildId)
      if (!ownGuild?.isAdmin) {
        return NextResponse.json({ error: "guild_not_accessible" }, { status: 403 })
      }
      // A second subscription would be charged on top of the first. Plans are changed in the customer portal (terms § 5).
      const running = await paidPlan(guildId)
      if (running) {
        return NextResponse.json({ error: running.discordId === discordId ? "plan_exists" : "plan_of_someone_else", tier: running.tier }, { status: 409 })
      }
    }

    // Paid plans only from 18 (terms § 3, owner decision F9 in issue #55).
    // The page asks for the confirmation; without it no Stripe session exists.
    if (ageConfirmed !== true) {
      return NextResponse.json({ error: "age_confirmation_required" }, { status: 400 })
    }
    const ageConfirmedAt = new Date().toISOString()

    // Start before the withdrawal period ends, knowing that compensation is
    // owed on withdrawal (§ 356 Abs. 4, § 357a Abs. 2 BGB; review H2).
    if (earlyStartConfirmed !== true) {
      return NextResponse.json({ error: "early_start_confirmation_required" }, { status: 400 })
    }

    const priceResolution = resolveStripePrice(selectedTier, billingCycle)

    const tierConfig = MEMBERSHIP_TIERS[selectedTier]

    const amount = priceOf(tierConfig, billingCycle)
    if (!amount || Number.isNaN(amount)) {
      return NextResponse.json({ error: "Unable to determine plan price" }, { status: 400 })
    }

    const normalizedAddress = addressFromForm(billingAddress)
    const preferences = await getUserPreferences(discordId)
    const preferenceAddress = addressFromPreferences(preferences)
    const resolvedAddress = normalizedAddress || preferenceAddress
    // The customer already linked to this account, or one with the account's
    // own verified email, or a new one. Never someone else's customer found
    // by the email typed into the form.
    const customerId = await ensureCustomer({
      discordId,
      verifiedEmail: auth.user?.email ?? null,
      name:
        typeof customerName === "string" && customerName.trim()
          ? customerName
          : preferences?.fullName?.trim()
            ? preferences.fullName.trim()
            : null,
    })
    if (!customerId) {
      return NextResponse.json({ error: "Unable to prepare the billing profile" }, { status: 500 })
    }
    if (resolvedAddress) {
      await stripe.customers.update(customerId, { address: resolvedAddress })
    }
    const targetGuildId = typeof guildId === "string" && guildId.length > 0 ? guildId : discordId
    const sessionParams = checkoutSession({
      tierConfig, selectedTier, billingCycle, amount, priceResolution, discordId, targetGuildId, guildName, customerEmail, customerName,
      customerId, requestLocale, successPath, cancelPath, ageConfirmedAt, normalizedAddress, hasAddress: Boolean(resolvedAddress),
    })

    // The contact email is not taken from the form: it proves ownership of
    // tickets and billing data. ensureCustomer already linked the customer.
    await upsertUserContact({
      discordId,
      stripeCustomerId: customerId,
    })

    const session = await stripe.checkout.sessions.create(sessionParams)

    return NextResponse.json(
      {
        url: session.url ?? null,
      },
      { status: 200 },
    )
  } catch (error) {
    logError("[VectoBeat] Checkout error:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ error: `Checkout failed: ${errorMessage}` }, { status: 500 })
  }
}
