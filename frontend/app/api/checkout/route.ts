import { periodEnd } from "@/lib/stripe-period"
import Stripe from "stripe"
import { stripe } from "@/lib/stripe"
import { resolveStripePrice } from "@/lib/stripe-prices"
import { type NextRequest, NextResponse } from "next/server"
import { MEMBERSHIP_TIERS, isMembershipTier, isSelfServiceTier } from "@/lib/memberships"
import { upsertUserContact, getUserPreferences } from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { ensureStripeCustomerForUser } from "@/lib/stripe-customers"
import { logError } from "@/lib/utils/error-handling"
import { checkoutSubmitNotice } from "@/lib/legal/checkout"
import { paymentsDisabledResponse, paymentsEnabled } from "@/lib/payments"
import { setting } from "@/lib/settings"
import { paidPlanOf } from "@/lib/stripe-tier"

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
const normalizedAppUrl = appUrl.replace(/\/$/, "")

const normalizeCountry = (value?: string | null): string | undefined => {
  if (!value || typeof value !== "string") return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.toUpperCase().slice(0, 2)
}

type CheckoutDeps = {
  verifyUser?: typeof verifyRequestForUser
  ensureCustomer?: typeof ensureStripeCustomerForUser
  paymentsOn?: () => boolean
  paidPlan?: typeof paidPlanOf
}

export const createCheckoutHandlers = (deps: CheckoutDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const ensureCustomer = deps.ensureCustomer ?? ensureStripeCustomerForUser
  const paymentsOn = deps.paymentsOn ?? (() => paymentsEnabled())

  const POST = async (request: NextRequest) => {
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

    if (!tierId || typeof tierId !== "string") {
      return NextResponse.json({ error: "Missing or invalid tierId" }, { status: 400 })
    }

    if (!isMembershipTier(tierId)) {
      return NextResponse.json({ error: "Unknown tier selected" }, { status: 400 })
    }
    const selectedTier = tierId.trim().toLowerCase() as keyof typeof MEMBERSHIP_TIERS
    if (!isSelfServiceTier(selectedTier)) {
      return NextResponse.json({ error: "tier_not_self_service" }, { status: 400 })
    }

    if (!["monthly", "yearly"].includes(billingCycle)) {
      return NextResponse.json({ error: "Invalid billing cycle" }, { status: 400 })
    }

    if (!customerEmail || typeof customerEmail !== "string") {
      return NextResponse.json({ error: "Missing customer email" }, { status: 400 })
    }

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
      const running = await (deps.paidPlan ?? paidPlanOf)(guildId)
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
    const earlyStartConfirmedAt = ageConfirmedAt

    const priceResolution = resolveStripePrice(selectedTier, billingCycle)
    const priceId: string | null = priceResolution.type === "id" ? priceResolution.value : null

    const tierConfig = MEMBERSHIP_TIERS[selectedTier]

    const amount =
      billingCycle === "monthly"
        ? tierConfig.monthlyPrice
        : tierConfig.yearlyPrice && tierConfig.yearlyPrice > 0
          ? tierConfig.yearlyPrice
          : (tierConfig.monthlyPrice ?? 0) * 12
    if (!amount || Number.isNaN(amount)) {
      return NextResponse.json({ error: "Unable to determine plan price" }, { status: 400 })
    }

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

    const preferences = await getUserPreferences(discordId)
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
    const billingInterval: "month" | "year" = billingCycle === "monthly" ? "month" : "year"

    const currency = (setting("STRIPE_DEFAULT_CURRENCY") || "eur").toLowerCase()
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
    const requestedLocale = typeof requestLocale === "string" ? requestLocale.trim().toLowerCase() : ""
    const envLocale = setting("STRIPE_LOCALE")?.trim().toLowerCase() ?? ""
    const locale =
      allowedLocales.find((entry) => entry === requestedLocale) ??
      allowedLocales.find((entry) => entry === envLocale) ??
      "de"

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem =
      priceId && priceId.startsWith("price_")
        ? {
          price: priceId,
          quantity: 1,
          adjustable_quantity: { enabled: false },
        }
        : {
          price_data: {
            currency,
            unit_amount: Math.round(priceResolution.type === "amount" ? priceResolution.value * 100 : amount * 100),
            recurring: {
              interval: billingInterval,
            },
            product_data: {
              name: `${tierConfig.name} (${billingCycle})` + (customerName ? ` — ${customerName}` : ""),
            },
          },
          quantity: 1,
          adjustable_quantity: { enabled: false },
        }

    const successUrlPath = typeof successPath === "string" && successPath.startsWith("/") ? successPath : "/success"
    const cancelUrlPath = typeof cancelPath === "string" && cancelPath.startsWith("/") ? cancelPath : "/failed"
    const successUrl = `${normalizedAppUrl}${successUrlPath}?session_id={CHECKOUT_SESSION_ID}`
    const cancelUrl = `${normalizedAppUrl}${cancelUrlPath}?session_id={CHECKOUT_SESSION_ID}`
    const checkoutMetadata = {
      tierId: selectedTier,
      tierName: tierConfig.name,
      billingCycle,
      discordId: discordId || "",
      guildId: targetGuildId,
      guildName: guildName || "",
      customerEmail,
      customerName: customerName || "",
      locale,
      ageConfirmedAt,
      earlyStartConfirmedAt,
      ...(normalizedAddress?.country ? { billingCountry: normalizedAddress.country } : {}),
    }

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      // § 312j Abs. 3 BGB: Stripe's button reads "Abonnieren"/"Subscribe";
      // the free text cannot be set, so custom_text.submit states right above
      // it that the click places an order with obligation to pay.
      submit_type: "subscribe",
      customer: customerId,
      customer_update: {
        // Always allow Stripe to attach/overwrite the address so tax ID collection works for fresh customers.
        address: "auto",
        name: "auto",
        shipping: resolvedAddress ? "auto" : undefined,
      },
      line_items: [lineItem],
      subscription_data: {
        description: `${tierConfig.name} (${billingCycle}) for ${guildName || "Discord server"}`,
        metadata: {
          ...checkoutMetadata,
          createdAt: new Date().toISOString(),
        },
      },
      metadata: checkoutMetadata,
      billing_address_collection: "required",
      payment_method_collection: "if_required",
      locale: locale as Stripe.Checkout.SessionCreateParams.Locale,
      allow_promotion_codes: true,
      automatic_tax: {
        enabled: true,
      },
      tax_id_collection: {
        enabled: true,
      },
      custom_text: {
        submit: { message: checkoutSubmitNotice(locale, billingCycle) },
      },
      consent_collection: {
        terms_of_service: "required",
      },
    }

    sessionParams.success_url = successUrl
    sessionParams.cancel_url = cancelUrl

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

  const GET = async (request: NextRequest) => {
  try {
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get("session_id")

    if (!sessionId) {
      return NextResponse.json({ error: "Missing session_id" }, { status: 400 })
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    })

    // Name, email and plan of a checkout: only for the account that started it.
    const ownerId = typeof session.metadata?.discordId === "string" ? session.metadata.discordId.trim() : ""
    if (!ownerId || !(await verifyUser(request, ownerId)).valid) {
      return NextResponse.json({ error: "Checkout session not found" }, { status: 404 })
    }

    const nextBilling = periodEnd(typeof session.subscription === "string" ? null : session.subscription)?.toISOString() ?? null

    return NextResponse.json({
      id: session.id,
      status: session.status,
      paymentStatus: session.payment_status,
      amountTotal: session.amount_total,
      currency: session.currency,
      customerEmail: session.customer_details?.email ?? session.customer_email ?? null,
      customerName: session.customer_details?.name ?? null,
      subscriptionId: typeof session.subscription === "string" ? session.subscription : (session.subscription?.id ?? null),
      nextBilling,
      metadata: session.metadata ?? {},
      tierId: session.metadata?.tierId ?? session.metadata?.tier ?? null,
      billingCycle: session.metadata?.billingCycle ?? null,
      guildId: session.metadata?.guildId ?? null,
      guildName: session.metadata?.guildName ?? null,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load checkout session"
    const status = message.toLowerCase().includes("no such checkout session") ? 404 : 500
    logError("[VectoBeat] Checkout session lookup failed:", error)
    return NextResponse.json({ error: message }, { status })
  }
}

  return { POST, GET }
}

const defaultHandlers = createCheckoutHandlers()
export const POST = defaultHandlers.POST
export const GET = defaultHandlers.GET
