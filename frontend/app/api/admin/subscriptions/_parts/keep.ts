/** Writes a new plan down. */
import { periodEnd, periodStart } from "@/lib/stripe-period"
import { NextResponse } from "next/server"
import { randomUUID } from "crypto"
import type Stripe from "stripe"
import { upsertSubscription } from "@/lib/db"
import type { ManualPlan } from "./stripe"

const parseDate = (value: any) => {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? date : null
}

type NewPlan = Omit<ManualPlan, "createdBy"> & { stripeSubscription: Stripe.Subscription }

/** Writes a plan down that Stripe has just created. */
export const keepPlan = async ({ updates, stripeSubscription, targetDiscordId, guildId, stripeCustomerId, normalizedTier, monthlyPrice }: NewPlan) => {
  const currentPeriodStart = periodStart(stripeSubscription) ?? parseDate(updates.currentPeriodStart) ?? new Date()
  const currentPeriodEnd = periodEnd(stripeSubscription) ?? parseDate(updates.currentPeriodEnd) ?? new Date()

  try {
    const subscription = await upsertSubscription({
      id: stripeSubscription.id || updates.subscriptionId || updates.id || `manual_${randomUUID()}`,
      discordId: targetDiscordId,
      guildId,
      guildName: updates.name ?? updates.guildName ?? null,
      stripeCustomerId,
      tier: normalizedTier,
      status: stripeSubscription.status || updates.status || "active",
      monthlyPrice,
      currentPeriodStart,
      currentPeriodEnd,
      // Explicit admin action: may assign the subscription to this account.
      allowOwnerChange: true,
    })

    if (!subscription) {
      throw new Error("Database upsert returned null")
    }

    return NextResponse.json({ subscription })
  } catch (dbError: any) {
    console.error("[VectoBeat] Database subscription sync failed:", dbError)
    return NextResponse.json(
      {
        error: "Database sync failed",
        details: dbError.message || "Unknown database error",
      },
      { status: 500 },
    )
  }
}
