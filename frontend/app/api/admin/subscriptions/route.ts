import { NextRequest, NextResponse } from "next/server"
import type Stripe from "stripe"
import { ensureStripeCustomerForUser } from "@/lib/stripe-customers"
import { getUserContact, listAllSubscriptions, updateSubscriptionById, upsertUserContact } from "@/lib/db"
import { normalizeTierId } from "@/lib/memberships"
import { paymentsDisabledResponse, paymentsEnabled } from "@/lib/payments"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"
import { createAtStripe } from "./_parts/stripe"
import { keepPlan } from "./_parts/keep"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "plans", "see", discordId)
  if (!guard.ok) return guard.response

  const subscriptions = await listAllSubscriptions()
  return NextResponse.json({ subscriptions })
}

export async function POST(request: NextRequest) {
  try {
    const { discordId, updates } = await request.json()
    if (!discordId || !updates) {
      return NextResponse.json({ error: "discordId and updates are required" }, { status: 400 })
    }

    const guard = await requireTeam(request, "plans", "change", discordId)
    if (!guard.ok) return guard.response
    // Sales off (#80): staff cannot start new paid subscriptions either.
    if (!paymentsEnabled()) {
      return paymentsDisabledResponse()
    }
    await auditTeam(guard, "plans", "create_plan", String(updates.discordServerId || updates.guildId || ""), { tier: String(updates.tier || "starter") })

    const targetDiscordId =
      typeof updates.discordId === "string" && updates.discordId.trim().length
        ? updates.discordId.trim()
        : discordId
    const guildId = updates.discordServerId || updates.guildId
    if (!guildId) {
      return NextResponse.json({ error: "discordServerId (guild) is required" }, { status: 400 })
    }

    const normalizedTier = normalizeTierId(updates.tier || "starter")
    const monthlyPrice =
      typeof updates.pricePerMonth === "number" && Number.isFinite(updates.pricePerMonth) ? updates.pricePerMonth : 0
    if (monthlyPrice <= 0) {
      return NextResponse.json({ error: "pricePerMonth must be greater than 0 to create a Stripe subscription" }, { status: 400 })
    }

    const contact = await getUserContact(targetDiscordId)
    const stripeCustomerId =
      (typeof updates.stripeCustomerId === "string" && updates.stripeCustomerId.trim()) ||
      (await ensureStripeCustomerForUser({
        discordId: targetDiscordId,
        name: updates.guildName || updates.name || null,
        contact,
      }))

    if (!stripeCustomerId) {
      return NextResponse.json({ error: "Unable to resolve or create Stripe customer" }, { status: 500 })
    }

    await upsertUserContact({ discordId: targetDiscordId, stripeCustomerId })

    let stripeSubscription: Stripe.Subscription
    try {
      stripeSubscription = await createAtStripe({ updates, normalizedTier, guildId, stripeCustomerId, targetDiscordId, createdBy: discordId, monthlyPrice })
    } catch (stripeError: any) {
      console.error("[VectoBeat] Stripe subscription creation failed:", stripeError)
      return NextResponse.json(
        {
          error: "Stripe creation failed",
          details: stripeError.message || "Unknown Stripe error",
        },
        { status: 400 },
      )
    }

    return await keepPlan({ updates, stripeSubscription, targetDiscordId, guildId, stripeCustomerId, normalizedTier, monthlyPrice })
  } catch (error: any) {
    console.error("[VectoBeat] Unexpected failure in subscription creation:", error)
    return NextResponse.json(
      {
        error: "Unable to create subscription",
        details: error.message || "Internal server error",
      },
      { status: 500 },
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { discordId, subscriptionId, updates } = await request.json()
    if (!discordId || !subscriptionId || !updates) {
      return NextResponse.json({ error: "discordId, subscriptionId, and updates are required" }, { status: 400 })
    }

    const guard = await requireTeam(request, "plans", "change", discordId)
    if (!guard.ok) return guard.response
    await auditTeam(guard, "plans", "change_plan", subscriptionId, { fields: Object.keys(updates).join(", ").slice(0, 200) })

    const payload: Record<string, any> = {}
    if (typeof updates.status === "string") {
      payload.status = updates.status
    }
    if (typeof updates.tier === "string") {
      payload.tier = updates.tier
    }
    if (typeof updates.pricePerMonth === "number" && Number.isFinite(updates.pricePerMonth)) {
      payload.monthlyPrice = updates.pricePerMonth
    }
    if (typeof updates.guildName === "string" || updates.guildName === null) {
      payload.guildName = updates.guildName
    }
    if (typeof updates.currentPeriodStart === "string") {
      payload.currentPeriodStart = new Date(updates.currentPeriodStart)
    }
    if (typeof updates.currentPeriodEnd === "string") {
      payload.currentPeriodEnd = new Date(updates.currentPeriodEnd)
    }

    const updated = await updateSubscriptionById(subscriptionId, payload)
    if (!updated) {
      return NextResponse.json({ error: "Subscription not found" }, { status: 404 })
    }

    return NextResponse.json({ subscription: updated })
  } catch (error) {
    console.error("[VectoBeat] Failed to update subscription:", error)
    return NextResponse.json({ error: "Unable to update subscription" }, { status: 500 })
  }
}
