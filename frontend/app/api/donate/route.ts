import { NextResponse, type NextRequest } from "next/server"
import { stripe } from "@/lib/stripe"
import type Stripe from "stripe"
import { getUserPreferences } from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { setting } from "@/lib/settings"
import { parseAmountToCents, resolveLocale, MIN_CENTS, currencyNow, smallestAmount } from "./_parts/amount"
import { buildAddressFromPrefs, createDonationCustomer } from "./_parts/customer"

/**
 * "Unterstützen": a voluntary one-off payment, outside the payment gate on
 * purpose (owner decision, security review F7: no donation receipt, nothing
 * in return). It is a mode "payment" checkout without plan, account or guild
 * metadata, so the Stripe webhook never turns it into a subscription: a
 * donation unlocks nothing. Test: tests/donation-unlocks-nothing.test.ts.
 */
const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")

const normalizedAppUrl = appUrl.replace(/\/$/, "")

const productNow = () => ({
  name: setting("DONATION_TITLE") || "VectoBeat unterstützen / Support VectoBeat",
  description:
    setting("DONATION_DESCRIPTION") ||
    "Freiwillige Zahlung ohne Gegenleistung, keine Spendenquittung. Voluntary payment without anything in return, no donation receipt.",
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const source = typeof body?.source === "string" ? body.source.slice(0, 40) : "footer"
    const amountCents = parseAmountToCents(body?.amount)
    const locale = resolveLocale(body?.locale)
    const email = typeof body?.email === "string" ? body.email.trim() : ""
    const name = typeof body?.name === "string" ? body.name.trim() : ""
    const discordId = typeof body?.discordId === "string" ? body.discordId.trim() : ""
    let billingName = name
    let billingAddress: Stripe.AddressParam | null = null

    // Saved name and address only for the signed-in owner of the discordId.
    const verified = discordId ? (await verifyRequestForUser(request, discordId)).valid : false
    if (verified) {
      const prefs = await getUserPreferences(discordId)
      billingName = name || prefs.fullName || ""
      billingAddress = buildAddressFromPrefs(prefs)
    }

    if (amountCents !== null && amountCents < MIN_CENTS) {
      return NextResponse.json({ error: "Minimum donation is €0.50." }, { status: 400 })
    }

    const currency = currencyNow()
    const donationProduct = productNow()
    const effectiveAmountCents = amountCents && Number.isFinite(amountCents) ? amountCents : smallestAmount()

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = {
      price_data: {
        currency,
        unit_amount: effectiveAmountCents,
        product_data: {
          ...donationProduct,
          metadata: { category: "donation", source },
        },
        tax_behavior: "inclusive",
      },
      quantity: 1,
      adjustable_quantity: { enabled: false },
    }

    const customer = verified && email ? await createDonationCustomer(email, billingName, billingAddress) : null

    // Card only, as before.
    const sessionPayload: Stripe.Checkout.SessionCreateParams = {
      mode: "payment",
      billing_address_collection: "required",
      allow_promotion_codes: false,
      allowed_payment_method_types: ["card"],
      line_items: [lineItem],
      success_url: `${normalizedAppUrl}/success?donation=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${normalizedAppUrl}/failed?donation=1`,
      metadata: {
        category: "donation",
        source,
        ...(amountCents ? { amountCents: String(amountCents) } : {}),
      },
      payment_intent_data: {
        description: `${donationProduct.name} (${currency.toUpperCase()})`,
        metadata: {
          category: "donation",
          source,
          createdAt: new Date().toISOString(),
          ...(amountCents ? { amountCents: String(amountCents) } : {}),
        },
      },
      locale: locale as any,
      automatic_tax: { enabled: Boolean(billingAddress?.country) },
    }

    if (customer?.id) {
      sessionPayload.customer = customer.id
      // Stripe refuses it without a customer.
      sessionPayload.customer_update = { address: "auto", name: "auto" }
    } else if (email) {
      sessionPayload.customer_email = email
    }

    const session = await stripe.checkout.sessions.create(sessionPayload)

    return NextResponse.json({ url: session.url }, { status: 200 })
  } catch (error) {
    console.error("[VectoBeat] Failed to create donation link:", error)
    // What Stripe says stays in the log: it can name accounts and settings.
    return NextResponse.json({ error: "Donation link creation failed" }, { status: 500 })
  }
}
