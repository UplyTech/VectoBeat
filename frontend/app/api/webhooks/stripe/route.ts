import { stripe } from "@/lib/stripe"
import { headers } from "next/headers"
import { type NextRequest, NextResponse } from "next/server"
import { upsertSubscription, upsertUserContact, findDiscordIdByStripeCustomerId } from "@/lib/db"
import type Stripe from "stripe"
import { deliverTelemetryWebhook } from "@/lib/telemetry-webhooks"
import { runCheckoutDuties } from "@/lib/stripe-checkout-duties"
import { setting } from "@/lib/settings"
import { periodEnd, periodStart } from "@/lib/stripe-period"
import { tierOfSubscription } from "@/lib/stripe-tier"
import { alarm } from "@/lib/team/alarm"

/**
 * The one Stripe webhook handler (security review F4). Register
 * https://vectobeat.uplytech.de/api/webhooks/stripe in Stripe;
 * /api/stripe/webhook re-exports this handler so an older registration keeps
 * working. See docs/deployment.md.
 */



const centsToMonthly = (unitAmount?: number | null, interval?: string) => {
  if (!unitAmount) return 0
  const amount = unitAmount / 100
  if (interval === "year") {
    return amount / 12
  }
  return amount
}

const extractGuildId = (metadata: Record<string, string | undefined>, fallback: string) => {
  return metadata.guildId || metadata.guild_id || metadata.discordGuildId || metadata.discordId || fallback
}

const handleSubscriptionUpsert = async (subscription: Stripe.Subscription) => {
  const metadata = subscription.metadata || {}
  const item = subscription.items?.data?.[0]
  const price = item?.price

  const monthlyPrice = centsToMonthly(price?.unit_amount, price?.recurring?.interval)
  const tierId = tierOfSubscription(subscription as Parameters<typeof tierOfSubscription>[0])
  const stripeCustomerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer && typeof subscription.customer === "object"
        ? (subscription.customer as Stripe.Customer).id
        : null
  let discordId = metadata.discordId || metadata.userId || null
  if (!discordId && stripeCustomerId) {
    discordId = await findDiscordIdByStripeCustomerId(stripeCustomerId)
  }
  if (!discordId) {
    discordId = subscription.customer?.toString?.() ?? ""
  }
  const guildId = extractGuildId(metadata, discordId || subscription.id)

  await upsertSubscription({
    id: subscription.id,
    discordId: discordId || guildId,
    guildId,
    guildName: metadata.guildName || metadata.guild_name || price?.nickname || null,
    stripeCustomerId,
    tier: tierId,
    status: subscription.status,
    monthlyPrice,
    currentPeriodStart:
      periodStart(subscription) ?? new Date(),
    currentPeriodEnd:
      periodEnd(subscription) ?? new Date(),
  })

  if (guildId) {
    void deliverTelemetryWebhook({
      guildId,
      event: "billing_usage",
      payload: {
        status: subscription.status,
        tier: tierId,
        monthlyPrice,
        currency: price?.currency || "eur",
        periodEnd:
          periodEnd(subscription),
        periodStart:
          periodStart(subscription),
        stripeSubscriptionId: subscription.id,
        stripeCustomerId,
      },
      source: "billing",
    })
  }

  if (discordId || guildId) {
    await upsertUserContact({
      discordId: discordId || guildId,
      // No email: the billing email is typed into the checkout form and is not
      // verified, while the contact email proves ownership of tickets.
      stripeCustomerId: stripeCustomerId ?? undefined,
    })
  }
}

/**
 * Asks Stripe for the present state. Messages arrive late and out of order: an old "updated" after the
 * end of a plan would bring it back. If Stripe does not answer, the message fails and comes again.
 */
const syncSubscription = async (subscriptionId?: string | null) => {
  if (!subscriptionId) return
  await handleSubscriptionUpsert(await stripe.subscriptions.retrieve(subscriptionId, { expand: ["items.data.price.product"] }))
}

const idOf = (value: unknown): string | null => (typeof value === "string" ? value : value && typeof value === "object" && "id" in value ? String(value.id) : null)
/** Since API version 2025-03 an invoice names its subscription under `parent`. */
const subscriptionOfInvoice = (invoice: Stripe.Invoice) =>
  idOf(invoice.parent?.subscription_details?.subscription) ?? idOf((invoice as { subscription?: unknown }).subscription)

export async function POST(request: NextRequest) {
  const webhookSecret = setting("STRIPE_WEBHOOK_SECRET")
  if (!webhookSecret) {
    return NextResponse.json({ error: "webhook_not_configured" }, { status: 501 })
  }
  const body = await request.text()
  const headersList = await headers()
  const signature = headersList.get("stripe-signature") || ""

  let event

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (error) {
    console.error("Webhook signature verification failed:", error)
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  try {
    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        await syncSubscription(event.data.object.id)
        break
      }

      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.async_payment_failed": {
        const checkoutSession = event.data.object as Stripe.Checkout.Session
        await syncSubscription(idOf(checkoutSession.subscription))
        if (event.type === "checkout.session.completed" && checkoutSession.mode === "subscription") {
          await runCheckoutDuties(checkoutSession, stripe)
        }
        break
      }

      case "invoice.paid":
      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice
        await syncSubscription(subscriptionOfInvoice(invoice))
        break
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice
        await syncSubscription(subscriptionOfInvoice(invoice))
        void alarm("payment", { key: invoice.id ?? "" })
        break
      }

      default:
        console.info("[VectoBeat] Unhandled webhook event type:", event.type)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error("Webhook processing error:", error)
    void alarm("payment", { key: "webhook" })
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 })
  }
}
