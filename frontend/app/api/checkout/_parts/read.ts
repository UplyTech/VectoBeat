/** Reads how an order went. */
import { periodEnd } from "@/lib/stripe-period"
import { stripe } from "@/lib/stripe"
import { NextResponse, type NextRequest } from "next/server"
import { logError } from "@/lib/utils/error-handling"
import type { CheckoutDeps } from "./start"

export const readCheckout = (verifyUser: Required<CheckoutDeps>["verifyUser"]) => async (request: NextRequest) => {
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
