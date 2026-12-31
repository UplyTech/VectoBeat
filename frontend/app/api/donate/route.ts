import { NextResponse, type NextRequest } from "next/server"
import { stripe } from "@/lib/stripe"
import type Stripe from "stripe"
import { getUserPreferences } from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { setting } from "@/lib/settings"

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

const MIN_CENTS = 50
const currencyNow = () => (setting("STRIPE_DEFAULT_CURRENCY") || "eur").toLowerCase()
const smallestAmount = () => Math.floor(Math.max(MIN_CENTS, Number(setting("DONATION_MIN_AMOUNT_CENTS")) || MIN_CENTS))

const productNow = () => ({
  name: setting("DONATION_TITLE") || "VectoBeat unterstützen / Support VectoBeat",
  description:
    setting("DONATION_DESCRIPTION") ||
    "Freiwillige Zahlung ohne Gegenleistung, keine Spendenquittung. Voluntary payment without anything in return, no donation receipt.",
})

const allowedLocales = [
  "auto",
  "bg",
  "cs",
  "da",
  "de",
  "el",
  "en",
  "en-gb",
  "es",
  "es-419",
  "et",
  "fi",
  "fil",
  "fr",
  "fr-ca",
  "hr",
  "hu",
  "id",
  "it",
  "ja",
  "ko",
  "lt",
  "lv",
  "ms",
  "mt",
  "nb",
  "nl",
  "pl",
  "pt",
  "pt-br",
  "ro",
  "ru",
  "sk",
  "sl",
  "sv",
  "th",
  "tr",
  "vi",
  "zh",
  "zh-hk",
  "zh-tw",
]

const parseAmountToCents = (value?: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(smallestAmount(), Math.floor(value * 100))
  }
  if (typeof value === "string") {
    const parsed = Number(value.replace(",", "."))
    if (Number.isFinite(parsed)) {
      return Math.max(smallestAmount(), Math.floor(parsed * 100))
    }
  }
  return null
}

const resolveLocale = (input?: unknown): string => {
  const requested = typeof input === "string" ? input.trim().toLowerCase() : ""
  const envLocale = setting("STRIPE_LOCALE")?.trim().toLowerCase() ?? ""
  return allowedLocales.find((entry) => entry === requested) ?? allowedLocales.find((entry) => entry === envLocale) ?? "de"
}

const normalizeCountry = (value?: string | null): string | undefined => {
  if (!value || typeof value !== "string") return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.toUpperCase().slice(0, 2)
}

const buildAddressFromPrefs = (prefs: any): Stripe.AddressParam | null => {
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
const createDonationCustomer = async (email: string, name: string, address: Stripe.AddressParam | null) =>
  stripe.customers.create({ email, name: name || undefined, address: address || undefined, metadata: { source: "donation" } })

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

    // Card only, as before. The field belongs to our fixed API version (lib/stripe.ts), newer types leave it out.
    const sessionPayload: Stripe.Checkout.SessionCreateParams & { payment_method_types: string[] } = {
      mode: "payment",
      billing_address_collection: "required",
      allow_promotion_codes: false,
      payment_method_types: ["card"],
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
