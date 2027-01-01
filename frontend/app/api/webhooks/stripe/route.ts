import { stripe } from "@/lib/stripe"
import { headers } from "next/headers"
import { NextResponse, type NextRequest } from "next/server"
import type Stripe from "stripe"
import { runCheckoutDuties } from "@/lib/stripe-checkout-duties"
import { setting } from "@/lib/settings"
import { alarm } from "@/lib/team/alarm"
import { syncSubscription, idOf, subscriptionOfInvoice } from "./_parts/subscription"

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
